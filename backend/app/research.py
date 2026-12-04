"""Fixed-path aggregate research artifacts. Never reads private account evidence."""
import json

from .config import ROOT

RESULTS = ROOT / 'research/results'
PUBLIC_ARTIFACTS = frozenset({'dataset_audit.json', 'model_decision.json', 'registry_revalidation.json',
    'advisory_evaluation.json', 'controlled_evaluation.json', 'dataset_provenance.json', 'supplementary_audit.json', 'scaling_latency.json'})


def read_artifact(name: str) -> dict | None:
    # Names are constants below, not request parameters. No pickle/joblib loading.
    if name not in PUBLIC_ARTIFACTS:
        return None
    path = RESULTS / name
    try:
        if path.stat().st_size > 4 * 1024 * 1024:
            return None
        data = json.loads(path.read_text(encoding='utf-8'))
        return data if isinstance(data, dict) else None
    except (OSError, ValueError, TypeError):
        return None


def research_summary() -> dict:
    audit = read_artifact('dataset_audit.json')
    model = read_artifact('model_decision.json')
    revalidation = read_artifact('registry_revalidation.json')
    evaluation = read_artifact('advisory_evaluation.json')
    controls = read_artifact('controlled_evaluation.json')
    provenance = read_artifact('dataset_provenance.json')
    supplementary = read_artifact('supplementary_audit.json')
    scaling = read_artifact('scaling_latency.json')
    return {
        'schema_version': 1, 'scope': 'public_reproducible_research_aggregates',
        'availability': 'available' if audit else 'unavailable',
        'dataset': audit,
        'provenance': provenance,
        'supplementary': supplementary,
        'scaling_latency': {k: v for k, v in scaling.items() if k not in {'names', 'timings'}} if scaling else None,
        'model': model or {'status': 'unavailable', 'validated': False, 'trained_models': [], 'selected_model': None},
        'registry_study': {k: v for k, v in revalidation.items() if k not in {'items', 'batch_timings'}} if revalidation else None,
        'advisory_study': {k: v for k, v in evaluation.items() if k not in {'predictions', 'timings'}} if evaluation else None,
        'controls': {k: v for k, v in controls.items() if k != 'results'} if controls else None,
        'limitations': ['Research artifacts are distinct from private scan statistics.',
                        'No validated ML model is deployed; authoritative registry/advisory evidence remains in control.'],
    }
