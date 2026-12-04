"""Research integrity, metrics arithmetic and safe missing-artifact behavior."""
import json

import pytest

from backend.app import research
from backend.researchlab.audit import audit_rows
from backend.researchlab.evaluate_controls import run_controls
from backend.researchlab.features import edit_distance, extract_features
from backend.researchlab.metrics import binary_metrics, percentile


def test_metrics_keep_unknowns_and_operational_recall_visible():
    metrics = binary_metrics([True, True, True, True, False, False, False], [True, True, False, None, False, True, None])
    assert metrics['confusion_matrix'] == [[1, 1, 1], [1, 2, 1]]
    assert metrics['accuracy'] == pytest.approx(3 / 5)
    assert metrics['precision'] == pytest.approx(2 / 3)
    assert metrics['f1'] == pytest.approx(2 / 3)
    assert metrics['coverage'] == pytest.approx(5 / 7)
    assert metrics['operational_recall'] == .5
    assert metrics['roc_auc'] is None


def test_undefined_metrics_are_null_not_perfect_or_zero():
    assert binary_metrics([], [])['accuracy'] is None
    result = binary_metrics([True, False], [None, None])
    assert result['accuracy'] is None and result['coverage'] == 0 and result['abstention_rate'] == 1
    with pytest.raises(ValueError):
        binary_metrics([True], [0])


def test_latency_quantiles_are_interpolated_and_validate_inputs():
    assert percentile([10, 20, 30], .95) == 29
    assert percentile([], .5) is None
    with pytest.raises(ValueError):
        percentile([float('nan')], .5)


def test_name_only_features_are_deterministic_and_exclude_registry_proxies():
    values = extract_features('abc-12')
    assert values['length'] == 6 and values['digit_count'] == 2 and values['token_count'] == 2
    assert values == extract_features('abc-12')
    assert edit_distance('requests', 'request') == 1
    assert not {'label', 'registry_status', 'pypi_status_code', 'metadata_present'} & values.keys()


@pytest.mark.parametrize('name', ['', 'a' * 215, 'foo/bar', 'a\nkey', 'naïve', None])
def test_invalid_feature_inputs_abstain_by_validation(name):
    with pytest.raises(ValueError):
        extract_features(name)


def test_dataset_audit_finds_alias_conflicts_and_prompt_leakage():
    def row(name, missing, prompt):
        return {'model': 'fixture', 'question': '', 'question_index': prompt, 'modules': [name],
                'modulenotfound': [name] if missing else [], 'module_count': 1, 'modulenotfound_count': int(missing)}
    summary, records = audit_rows([row('Foo_Bar', True, 1), row('foo-bar', False, 2), row('other', False, 2)])
    assert summary['class_distribution_unique']['conflicting'] == 1
    assert summary['connected_groups'] == 1 and not summary['supervised_gate']['passed']
    assert summary['missing_or_blank_fields']['question'] == 3
    assert next(r for r in records if r['canonical_name'] == 'foo-bar')['source_reported_missing'] is None


def test_controlled_ablation_preserves_uncertainty_and_independent_findings():
    result = run_controls()
    assert result['synthetic'] and result['passed'] == result['checks'] == 36
    timeout = [row for row in result['results'] if row['case'] == 'timeout']
    assert all('package_not_found' not in row['findings'] for row in timeout)


def test_artifact_reader_is_fixed_path_and_has_honest_missing_fallback(tmp_path, monkeypatch):
    monkeypatch.setattr(research, 'RESULTS', tmp_path)
    assert research.read_artifact('../.env') is None
    (tmp_path / 'dataset_audit.json').write_text('invalid JSON')
    result = research.research_summary()
    assert result['availability'] == 'unavailable'
    assert not result['model']['validated'] and not result['model']['trained_models']
    # Even a locally present model binary is never imported, deserialized or executed.
    (tmp_path / 'model.pkl').write_bytes(b'not a trusted model')
    assert research.read_artifact('model.pkl') is None


def test_public_research_excludes_per_name_and_per_scan_evidence(tmp_path, monkeypatch):
    monkeypatch.setattr(research, 'RESULTS', tmp_path)
    (tmp_path / 'dataset_audit.json').write_text(json.dumps({'source_records': 1}))
    (tmp_path / 'registry_revalidation.json').write_text(json.dumps({'eligible': 1, 'items': [{'private_canary': True}], 'batch_timings': ['canary']}))
    (tmp_path / 'advisory_evaluation.json').write_text(json.dumps({'cases': 1, 'predictions': ['canary'], 'timings': []}))
    (tmp_path / 'controlled_evaluation.json').write_text(json.dumps({'checks': 1, 'results': ['canary']}))
    result = research.research_summary()
    assert 'private_canary' not in json.dumps(result) and 'canary' not in json.dumps(result)


def test_research_http_is_public_but_history_remains_private(client_factory):
    client = client_factory()
    from backend.app.auth import require_user
    client.app.dependency_overrides.pop(require_user)
    response = client.get('/api/v1/research')
    assert response.status_code == 200 and response.json()['scope'] == 'public_reproducible_research_aggregates'
    assert client.get('/api/v1/scans').status_code == 401


def test_recorded_metrics_recompute_from_the_raw_prediction_ledger():
    from backend.app.config import ROOT
    ledger = json.loads((ROOT / 'research/results/advisory_evaluation.json').read_text())
    for system in ledger['systems']:
        rows = [row for row in ledger['predictions'] if row['strategy'] == system['strategy']]
        assert binary_metrics([r['expected'] for r in rows], [r['predicted'] for r in rows]) == system['metrics']


def test_manual_boundary_annotations_match_the_frozen_source_ranges():
    from packaging.version import Version

    from backend.app.config import ROOT
    cases = json.loads((ROOT / 'research/advisory_cases.json').read_text())['cases']
    sources = {r['id']: r for r in json.loads((ROOT / 'research/results/advisory_sources.json').read_text())}
    for case in cases:
        affected = sources[case['advisory']]['affected']
        target = next(row for row in affected if row['package']['name'] == case['name'] and row['package']['ecosystem'] == case['ecosystem'])
        decisions = []
        for interval in target['ranges']:
            if interval['type'] not in {'ECOSYSTEM', 'SEMVER'}:
                continue
            lower = Version('0')
            for event in interval['events']:
                if 'introduced' in event:
                    lower = Version(event['introduced'])
                if 'fixed' in event:
                    decisions.append(lower <= Version(case['version']) < Version(event['fixed']))
                if 'last_affected' in event:
                    decisions.append(lower <= Version(case['version']) <= Version(event['last_affected']))
        assert any(decisions) == case['expected'], case
