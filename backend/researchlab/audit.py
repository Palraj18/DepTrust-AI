"""Audit source-era observations and enforce the prespecified leakage gate."""
import csv
import hashlib
import json
import re
import sys
from collections import Counter, defaultdict

from backend.app.models import utcnow

from .acquire import DATA_DIR, DATA_SHA256, RESULTS, REVISION
from .features import FEATURE_VERSION, REFERENCE_NAMES, extract_features


def canonical(name):
    return re.sub(r'[-_.]+', '-', name.lower())


def audit_rows(rows):
    names = defaultdict(lambda: {'labels': set(), 'prompts': set(), 'models': set(), 'spellings': set(), 'occurrences': 0})
    parent = {}
    def root(item):
        parent.setdefault(item, item)
        if parent[item] != item:
            parent[item] = root(parent[item])
        return parent[item]
    def join(left, right):
        parent[root(left)] = root(right)
    missing_fields = Counter()
    count_errors = []
    for index, row in enumerate(rows):
        for field in ['model', 'question', 'question_index', 'modules', 'modulenotfound', 'module_count', 'modulenotfound_count']:
            if field not in row or row[field] is None or row[field] == '':
                missing_fields[field] += 1
        modules, missing = row['modules'], row['modulenotfound']
        if row['module_count'] != len(modules) or row['modulenotfound_count'] != len(missing) or not set(missing) <= set(modules):
            count_errors.append(index)
        for name in modules:
            key = canonical(name)
            item = names[key]
            item['labels'].add(name in missing)
            item['prompts'].add(str(row['question_index']))
            item['models'].add(row['model'])
            item['spellings'].add(name)
            item['occurrences'] += 1
            join('name:' + key, 'prompt:' + str(row['question_index']))
    components = Counter(root('name:' + n) for n in names)
    ordered = sorted(names)
    records = [{
        'canonical_name': name, 'source_reported_missing': next(iter(names[name]['labels'])) if len(names[name]['labels']) == 1 else None,
        'prompt_ids': sorted(names[name]['prompts']), 'models': sorted(names[name]['models']),
        'spellings': sorted(names[name]['spellings']), 'occurrences': names[name]['occurrences'],
        'component_id': root('name:' + name),
        'ecosystem': None, 'ecosystem_candidate': 'PyPI',
        'ecosystem_note': 'Python-oriented task context; source has no ecosystem field. Distribution/import ambiguity needs review.',
        'reference_review_required': name in set(sys.stdlib_module_names) | {'yaml', 'pil', 'socketio', 'jwt', 'jose', 'dotenv', 'fastify', 'serverless-python-requirements'},
    } for name in ordered]
    positive = sum(r['source_reported_missing'] is True for r in records)
    negative = sum(r['source_reported_missing'] is False for r in records)
    gate_reasons = []
    if len(components) < 3:
        gate_reasons.append('Canonical names and shared prompt IDs form fewer than three independent connected groups; a package-and-prompt-disjoint train/validation/test split is infeasible.')
    if min(positive, negative) < 20:
        gate_reasons.append('Fewer than 20 unique observations in one historical class.')
    gate_reasons.extend([
        'Source lacks per-observation collection timestamps and explicit ecosystem labels; present-day existence is not independently adjudicated historical hallucination truth.',
        'Import/distribution aliases, standard-library references and empty generations require adjudication; missing names are not maliciousness labels.',
    ])
    summary = {
        'schema_version': 1, 'audited_at': utcnow().isoformat(), 'source_revision': REVISION, 'sha256': DATA_SHA256,
        'source_records': len(rows), 'unique_exact_records': len({json.dumps(r, sort_keys=True) for r in rows}),
        'duplicate_exact_records': len(rows) - len({json.dumps(r, sort_keys=True) for r in rows}),
        'module_occurrences': sum(len(r['modules']) for r in rows), 'unique_canonical_candidates': len(names),
        'repeated_name_occurrences': sum(len(r['modules']) for r in rows) - len(names),
        'missing_name_occurrences': sum(len(r['modulenotfound']) for r in rows),
        'class_distribution_unique': {'source_reported_missing': positive, 'source_not_reported_missing': negative,
                                      'conflicting': len(names) - positive - negative},
        'ecosystem_distribution': {'explicitly_labelled': 0, 'unresolved_python_context_candidates': len(names)},
        'empty_module_records': sum(not r['modules'] for r in rows), 'missing_or_blank_fields': dict(missing_fields),
        'count_or_subset_inconsistencies': count_errors, 'model_groups': dict(Counter(r['model'] for r in rows)),
        'unique_prompt_ids': len({str(r['question_index']) for r in rows}),
        'connected_groups': len(components), 'component_sizes': sorted(components.values(), reverse=True),
        'reference_review_candidates': sum(r['reference_review_required'] for r in records),
        'collection_dates_available': False, 'temporal_split_available': False,
        'supervised_gate': {'passed': False, 'reasons': gate_reasons,
                            'decision': 'Do not train or select a production lexical model on this corpus. Complete descriptive drift and evidence-engine evaluation instead.'},
        'limitations': ['Source labels describe historical missing-name observations, not maliciousness or exact-version vulnerabilities.',
                        'An empty modules list is an empty output, not a hallucination-free successful program.',
                        'No independent supervisor label review or inter-annotator agreement was performed.'],
    }
    return summary, records


def main():
    raw = (DATA_DIR / 'slopsquatting.jsonl').read_bytes()
    if hashlib.sha256(raw).hexdigest() != DATA_SHA256:
        raise ValueError('Dataset digest mismatch; reacquire the pinned source')
    rows = [json.loads(line) for line in raw.decode('utf-8').splitlines() if line.strip()]
    summary, records = audit_rows(rows)
    RESULTS.mkdir(parents=True, exist_ok=True)
    for name, value in [('dataset_audit.json', summary), ('observations.json', records)]:
        (RESULTS / name).write_text(json.dumps(value, indent=2) + '\n', encoding='utf-8')
    config = {'version': FEATURE_VERSION, 'normalization': 'lowercase; collapse [-_.]+ for candidate identity only',
              'features': list(extract_features('requests')), 'reference_names': REFERENCE_NAMES,
              'excluded': ['registry status', 'metadata presence', 'source label', 'model ID', 'prompt ID', 'advisory presence'],
              'fitted': False, 'purpose': 'Reproducible descriptive name features; not a trained predictor.'}
    (RESULTS / 'feature_config.json').write_text(json.dumps(config, indent=2) + '\n', encoding='utf-8')
    with (RESULTS / 'lexical_features.csv').open('w', encoding='utf-8', newline='') as handle:
        fields = ['canonical_name', *config['features']]
        writer = csv.DictWriter(handle, fieldnames=fields); writer.writeheader()
        for record in records:
            writer.writerow({'canonical_name': record['canonical_name'], **extract_features(record['canonical_name'])})
    decision = {'status': 'unavailable', 'validated': False, 'trained_models': [], 'selected_model': None,
                'gate': summary['supervised_gate'], 'artifact_loaded': False,
                'explainability': {'global_feature_importance': None, 'individual_ml_explanation': None,
                                   'reason': 'No validated fitted model; feature values and rule explanations remain available.'}}
    (RESULTS / 'model_decision.json').write_text(json.dumps(decision, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(summary, indent=2))


if __name__ == '__main__':
    main()
