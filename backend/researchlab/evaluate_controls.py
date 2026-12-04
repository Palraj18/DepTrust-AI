"""Controlled evidence-to-finding conformance; fixtures are not empirical labels."""
import json
from datetime import timedelta
from time import perf_counter

from backend.app.config import Settings
from backend.app.engine import explain
from backend.app.models import (
    Advisory,
    AdvisoryResult,
    Evidence,
    ManualPackage,
    RegistryResult,
    Strategy,
    utcnow,
)
from backend.app.parsers import parse_manual

from .acquire import RESULTS


def run_controls():
    settings = Settings(_env_file=None)
    source = Evidence(source='controlled_fixture', source_url=None, details={'synthetic': True})
    cases = [
        {'id': 'registered', 'registry': 'exists', 'version_state': 'exists', 'expected': ['registry_exists', 'version_exists']},
        {'id': 'absent', 'registry': 'not_found_public', 'version_state': 'not_checked', 'expected': ['package_not_found'], 'forbidden': ['reported_malicious']},
        {'id': 'timeout', 'registry': 'unknown', 'version_state': 'unknown', 'error': 'timeout', 'expected': ['insufficient_evidence'], 'forbidden': ['package_not_found']},
        {'id': 'rate-limit', 'registry': 'unknown', 'version_state': 'unknown', 'error': 'rate_limited', 'expected': ['insufficient_evidence'], 'forbidden': ['package_not_found']},
        {'id': 'missing-version', 'registry': 'exists', 'version_state': 'not_found', 'expected': ['version_not_found'], 'forbidden': ['package_not_found']},
        {'id': 'unsupported', 'registry': 'unsupported', 'version_state': 'not_checked', 'expected': ['unsupported_reference'], 'forbidden': ['package_not_found']},
        {'id': 'vulnerable', 'registry': 'exists', 'version_state': 'exists', 'advisory': 'vulnerability', 'expected': ['registry_exists']},
        {'id': 'malicious-and-absent', 'registry': 'not_found_public', 'version_state': 'not_checked', 'advisory': 'malicious', 'expected': ['package_not_found']},
        {'id': 'missing-metadata', 'registry': 'exists', 'version_state': 'exists', 'incomplete': True, 'expected': ['registry_exists']},
        {'id': 'young-lookalike', 'registry': 'exists', 'version_state': 'exists', 'name': 'reqeusts', 'young': True, 'expected': ['registry_exists'], 'forbidden': ['reported_malicious']},
        {'id': 'osv-outage', 'registry': 'exists', 'version_state': 'exists', 'osv_error': True, 'expected': ['registry_exists']},
        {'id': 'unresolved-version', 'registry': 'exists', 'version_state': 'unresolved', 'version': '>=1', 'expected': ['version_unresolved'], 'forbidden': ['known_vulnerability']},
    ]
    results = []
    for strategy in Strategy:
        for case in cases:
            dep = parse_manual([ManualPackage(ecosystem='PyPI', name=case.get('name', 'requests'), version=case.get('version', '2.19.1'))], settings)[0]
            metadata = {} if case.get('incomplete') else {'version_count': 1 if case.get('young') else 20,
                'first_release_at': (utcnow() - timedelta(days=1 if case.get('young') else 1000)).isoformat()}
            registry = RegistryResult(state=case['registry'], version_state=case['version_state'],
                error=case.get('error'), metadata=metadata, evidence=[source])
            osv = AdvisoryResult(state='not_checked', evidence=[source])
            expected = list(case['expected']); forbidden = list(case.get('forbidden', []))
            if strategy != Strategy.registry_only:
                if case.get('advisory'):
                    malicious = case['advisory'] == 'malicious'
                    advisory = Advisory(advisory_id='CONTROL-REPORT', summary='Synthetic conformance fixture',
                        reported_malicious=malicious, malicious_evidence='controlled provenance' if malicious else None, evidence=[source])
                    osv = AdvisoryResult(state='matched', scope='exact_version', assessed_version=dep.exact_version, advisories=[advisory], evidence=[source])
                    expected.append('reported_malicious' if malicious else 'known_vulnerability')
                elif case.get('osv_error'):
                    osv = AdvisoryResult(state='unknown', error='timeout', evidence=[source]); expected.append('insufficient_evidence')
                elif dep.exact_version:
                    osv = AdvisoryResult(state='no_known_advisories', scope='exact_version', assessed_version=dep.exact_version, evidence=[source])
                else:
                    osv = AdvisoryResult(state='version_unresolved', evidence=[source])
            else:
                forbidden.extend(['known_vulnerability', 'reported_malicious'])
            if strategy == Strategy.hybrid and case.get('incomplete'):
                expected.append('insufficient_evidence')
            if strategy == Strategy.hybrid and case.get('young'):
                expected.append('suspicious_indicator')
            start = perf_counter(); findings, score = explain(dep, registry, osv, settings, strategy)
            elapsed = (perf_counter() - start) * 1000
            types = {finding.finding_type for finding in findings}
            complete_explanations = all(f.evidence and f.explanation and f.rule_id and f.confidence_limitations and f.recommended_action for f in findings)
            passed = set(expected) <= types and not set(forbidden) & types and complete_explanations
            if case.get('incomplete') and strategy == Strategy.hybrid:
                passed = passed and score.value is None
            results.append({'strategy': strategy.value, 'case': case['id'], 'passed': bool(passed),
                'expected': expected, 'forbidden': forbidden, 'findings': sorted(types), 'rule_index': score.value,
                'elapsed_ms': elapsed, 'explanation_fields_complete': bool(complete_explanations)})
    return {'evaluated_at': utcnow().isoformat(), 'study': 'Controlled evidence-to-finding conformance',
            'synthetic': True, 'cases': len(cases), 'checks': len(results), 'passed': sum(r['passed'] for r in results),
            'results': results, 'limitations': ['Constructed evidence states test engine behavior, not real-world detection accuracy, malware prevalence or transport handling.',
                'Application network fault handling is separately covered by backend regression tests.',
                'Heuristic-on/off strategy comparison is an engineering ablation; no causal human-utility claim is made.']}


def main():
    output = run_controls()
    (RESULTS / 'controlled_evaluation.json').write_text(json.dumps(output, indent=2) + '\n', encoding='utf-8')
    print('Controlled checks:', output['passed'], '/', output['checks'])
    if output['passed'] != output['checks']:
        raise RuntimeError('Controlled engine conformance failed; inspect recorded results')


if __name__ == '__main__':
    main()
