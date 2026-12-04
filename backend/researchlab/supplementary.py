"""Bounded text-only audit of the closest licensed supplementary candidate."""
import csv
import hashlib
import io
import json
from collections import Counter, defaultdict

import httpx

from backend.app.config import ROOT
from backend.app.models import utcnow

from .acquire import RESULTS

REVISION = '1aeb7f57a8aa3e095317bcf8b0c0e473a1ceba28'
BASE = f'https://raw.githubusercontent.com/sargamsahu1011/package-hallucination-detector/{REVISION}/'
EXPECTED_SHA256 = {
    'LICENSE': '9df6de11460436b18812ed0c9dc834ce47143d8ef8c1483736bdbd51f79685ed',
    'README.md': '1acd8a0e66b55d6bce60962db9048776da775ee1def274cfdb15b3ad4aa072ac',
    'docs/SARGAM_METHODS.md': '36a9c17a252a35c6f31e3daa23a26503874b5a18076546d534214b794d2f0bbc',
    'data/processed/raw_master_dataset.csv': 'a0253a5de44f1f7accc76d6f9dc48618fc2d7e6c36f2b8afbe45e2853665c927',
}


def main():
    folder = ROOT / 'datasets/names-can-hurt'
    folder.mkdir(parents=True, exist_ok=True)
    manifest = []
    with httpx.Client(timeout=30, trust_env=False, follow_redirects=False) as client:
        for name in ['LICENSE', 'README.md', 'docs/SARGAM_METHODS.md', 'data/processed/raw_master_dataset.csv']:
            path = folder / name
            if not path.exists():
                with client.stream('GET', BASE + name) as response:
                    response.raise_for_status(); contents = bytearray()
                    for chunk in response.iter_bytes():
                        contents.extend(chunk)
                        if len(contents) > 16 * 1024 * 1024:
                            raise ValueError('Supplementary text acquisition cap exceeded')
                path.parent.mkdir(parents=True, exist_ok=True); path.write_bytes(contents)
            raw = path.read_bytes()
            if hashlib.sha256(raw).hexdigest() != EXPECTED_SHA256[name]:
                raise ValueError('Supplementary source digest differs from the reviewed pinned copy')
            manifest.append({'path': name, 'url': BASE + name, 'bytes': len(raw), 'sha256': hashlib.sha256(raw).hexdigest()})
    raw = (folder / 'data/processed/raw_master_dataset.csv').read_text(encoding='utf-8-sig')
    rows = list(csv.DictReader(io.StringIO(raw)))
    fields = list(rows[0])
    # Audit counts and label/status contingency without publishing generated responses.
    categorical = {field: dict(Counter(row[field] for row in rows)) for field in fields
                   if any(term in field.lower() for term in ['label', 'status', 'model_id', 'snapshot_date'])
                   and len({row[field] for row in rows}) < 100}
    name_field = next((f for f in fields if f in {'package_name', 'package', 'name'}), None)
    names = defaultdict(set)
    label_field = next((f for f in fields if 'label' in f.lower()), None)
    if name_field:
        from .audit import canonical
        for row in rows:
            if row[name_field].strip() and row.get(label_field):
                names[canonical(row[name_field])].add(row.get(label_field))
    parent = {}
    def root(key):
        parent.setdefault(key, key)
        if parent[key] != key:
            parent[key] = root(parent[key])
        return parent[key]
    for row in rows:
        if row.get(name_field, '').strip() and row.get(label_field):
            parent[root('name:' + canonical(row[name_field]))] = root('prompt:' + row['prompt_id'])
    components = Counter(root('name:' + name) for name in names)
    historical_names = {row['canonical_name'] for row in json.loads((RESULTS / 'observations.json').read_text(encoding='utf-8'))}
    status_field = next((f for f in fields if 'status_code' in f), None)
    contingency = Counter((row.get(label_field), row.get(status_field)) for row in rows)
    summary = {
        'audited_at': utcnow().isoformat(), 'source': 'Names Can Hurt companion repository', 'revision': REVISION,
        'license': 'Repository MIT; generated outputs have upstream provider terms; no third-party model artifact acquired.',
        'files': manifest, 'rows': len(rows), 'columns': fields,
        'unique_names': len(names), 'conflicting_name_labels': sum(len(labels) > 1 for labels in names.values()),
        'labelled_rows': sum(bool(row.get(label_field)) and bool(row.get(name_field)) for row in rows),
        'labelled_unique_classes': dict(Counter(next(iter(labels)) for labels in names.values() if len(labels) == 1)),
        'prompt_package_connected_groups': len(components), 'component_sizes': sorted(components.values(), reverse=True),
        'overlap_with_trendmicro_names': len(set(names) & historical_names),
        'missing_values': {f: sum(not row[f].strip() for row in rows) for f in fields}, 'categorical_counts': categorical,
        'label_registry_status_table': [{'label': label, 'status_code': status, 'rows': count} for (label, status), count in contingency.items()],
        'decision': 'Not approved as an independently adjudicated leakage-free production training/holdout corpus.',
        'reasons': ['The target is a source verification label; registry status and metadata-presence features can reveal the target and must be excluded.',
            'The largest joint package/prompt component contains 445 of 464 names; only 19 remain outside it, preventing the planned independent development and holdout partitions.',
            'Shared package/prompt connected components are recorded explicitly; do not relax the prespecified package-and-prompt-disjoint split after seeing data.',
            'The source documents package/prompt leakage in its original experiments; published correction does not independently adjudicate label meaning or establish temporal generalization.',
            'Registered lookalikes, import aliases and historical registry absence are different claims; source labels require per-case adjudication before combining datasets.',
            'A root license and an existing RF model do not establish a validated DepTrust model; no upstream pickle is loaded.'],
        'other_candidates': [
            {'source': 'DepScope', 'url': 'https://github.com/cuttalo/depscope-hallucinations-dataset', 'license': 'CC-BY-NC-SA-4.0',
             'decision': 'Positive candidate reports only, changing snapshots and AI-origin/alias adjudication needed; no independently matched negative class. Not combined with popular-package negatives.'},
            {'source': 'OpenSSF malicious-packages', 'url': 'https://github.com/ossf/malicious-packages', 'license': 'Apache-2.0',
             'decision': 'Reported-malicious metadata is a different target with no matched benign cohort; not a hallucination-training substitute.'},
            {'source': 'USENIX 9.9 GB artifact', 'decision': 'Explicitly excluded; not downloaded.'}],
    }
    RESULTS.mkdir(parents=True, exist_ok=True)
    (RESULTS / 'supplementary_audit.json').write_text(json.dumps(summary, indent=2) + '\n', encoding='utf-8')
    (RESULTS / 'NAMES_CAN_HURT_LICENSE.txt').write_bytes((folder / 'LICENSE').read_bytes())
    print(json.dumps({k: v for k, v in summary.items() if k not in {'files', 'other_candidates'}}, indent=2))


if __name__ == '__main__':
    main()
