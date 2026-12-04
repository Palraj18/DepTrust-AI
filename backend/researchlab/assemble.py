"""Export safe machine-readable tables and freeze the research artifact inventory."""
import csv
import hashlib
import json

from backend.app.models import utcnow
from backend.app.reports import csv_cell

from .acquire import RESULTS


def write_csv(name, rows):
    if not rows:
        return
    fields = sorted({k for row in rows for k, value in row.items() if not isinstance(value, (dict, list))})
    with (RESULTS / name).open('w', newline='', encoding='utf-8') as handle:
        writer = csv.DictWriter(handle, fieldnames=fields, extrasaction='ignore'); writer.writeheader()
        writer.writerows({k: csv_cell(row.get(k)) for k in fields} for row in rows)


def main():
    def read(name): return json.loads((RESULTS / name).read_text(encoding='utf-8'))
    advisory = read('advisory_evaluation.json'); registry = read('registry_revalidation.json'); scaling = read('scaling_latency.json')
    write_csv('advisory_predictions.csv', advisory['predictions'])
    write_csv('advisory_metrics.csv', [{'strategy': row['strategy'], 'applicable': row['applicable'], **row['metrics']} for row in advisory['systems']])
    write_csv('advisory_latency.csv', advisory['timings']); write_csv('scaling_latency.csv', scaling['timings'])
    write_csv('registry_observations.csv', registry['items'])
    model = read('model_decision.json'); extra = read('supplementary_audit.json')
    model['supplementary_review'] = {key: extra[key] for key in ['source', 'revision', 'labelled_rows', 'unique_names', 'component_sizes', 'decision', 'reasons']}
    model['candidate_models'] = {name: 'not_trained: independent-data gate unmet' for name in ['Dummy', 'Logistic Regression', 'Decision Tree', 'Random Forest']}
    (RESULTS / 'model_decision.json').write_text(json.dumps(model, indent=2) + '\n', encoding='utf-8')
    inventory = {'created_at': utcnow().isoformat(), 'files': []}
    for path in sorted(RESULTS.rglob('*')):
        if path.is_file() and path.name != 'artifact_inventory.json':
            raw = path.read_bytes(); inventory['files'].append({'path': path.relative_to(RESULTS).as_posix(), 'bytes': len(raw), 'sha256': hashlib.sha256(raw).hexdigest()})
    (RESULTS / 'artifact_inventory.json').write_text(json.dumps(inventory, indent=2) + '\n', encoding='utf-8')
    print('Exported research CSV tables and SHA-256 inventory.')


if __name__ == '__main__':
    main()
