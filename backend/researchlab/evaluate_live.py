"""Small, explicitly scoped real-advisory boundary and cold/warm experiment."""
import asyncio
import hashlib
import json
from time import perf_counter

import httpx

from backend.app.config import ROOT, Settings
from backend.app.models import ManualPackage, Strategy, utcnow
from backend.app.parsers import parse_manual
from backend.app.service import Scanner
from backend.app.upstream import SafeHTTP

from .acquire import RESULTS
from .metrics import binary_metrics, percentile


async def main():
    manifest_path = ROOT / 'research/advisory_cases.json'
    cases = json.loads(manifest_path.read_text(encoding='utf-8'))['cases']
    settings = Settings(_env_file=None, max_concurrency=4)
    packages = list({(r['ecosystem'], r['name'], r['version']) for r in cases})
    packages.sort()
    deps = parse_manual([ManualPackage(ecosystem=e, name=n, version=v) for e, n, v in packages], settings)
    systems, predictions, timings, evidence = [], [], [], []
    async with httpx.AsyncClient(timeout=10, trust_env=False, follow_redirects=False,
                                 headers={'User-Agent': 'DepTrust-AI/0.5 research boundary study'}) as client:
        for strategy in Strategy:
            first_results = None
            for repeat in range(3):
                # Separate transport/cache each cold run; identical manifest for all strategies.
                scanner = Scanner(SafeHTTP(client, settings), settings)
                for cache in ['cold', 'warm']:
                    started = perf_counter()
                    report = await scanner.scan(deps, source_type='manual', source_text=manifest_path.name,
                                                 strategy=strategy, ai_generated_origin=False)
                    elapsed = (perf_counter() - started) * 1000
                    registry_evidence = [ev for r in report.results for ev in r.registry.evidence]
                    advisory_evidence = [ev for r in report.results for ev in r.vulnerabilities.evidence]
                    upstream_evidence = registry_evidence + advisory_evidence
                    timings.append({'strategy': strategy.value, 'cache': cache, 'repeat': repeat,
                        'dependencies': len(deps), 'wall_ms': elapsed, 'partial': report.partial_failure,
                        'cached_evidence': sum(ev.cached for ev in upstream_evidence), 'evidence_count': len(upstream_evidence)})
                    if repeat == 0 and cache == 'cold':
                        first_results = {(r.dependency.ecosystem.value, r.dependency.name, r.dependency.exact_version): r for r in report.results}
                        evidence.append({'strategy': strategy.value, 'report': report.model_dump(mode='json')})
            actual, predicted = [], []
            for case in cases:
                result = first_results[case['ecosystem'], case['name'], case['version']]
                identifiers = {identity for a in result.vulnerabilities.advisories for identity in [a.advisory_id, *a.aliases]}
                decision = case['advisory'] in identifiers if result.vulnerabilities.state in {'matched', 'no_known_advisories'} else None
                actual.append(case['expected']); predicted.append(decision)
                predictions.append({**case, 'strategy': strategy.value, 'predicted': decision,
                    'registry': result.registry.state, 'version_state': result.registry.version_state,
                    'advisory_state': result.vulnerabilities.state,
                    'reason': 'Specific advisory ID or alias membership; not overall package safety.'})
            metrics = binary_metrics(actual, predicted)
            latency = {cache: {'n': 3, 'p50_ms': percentile([t['wall_ms'] for t in timings if t['strategy'] == strategy.value and t['cache'] == cache], .5),
                'p95_ms': percentile([t['wall_ms'] for t in timings if t['strategy'] == strategy.value and t['cache'] == cache], .95)} for cache in ['cold', 'warm']}
            systems.append({'strategy': strategy.value, 'task': 'specific_advisory_membership',
                'applicable': strategy != Strategy.registry_only, 'metrics': metrics, 'latency': latency})
            print(strategy.value, 'eligible decisions', metrics['decided'], '/', metrics['n'])
    output = {'schema_version': 1, 'evaluated_at': utcnow().isoformat(), 'case_manifest_sha256': hashlib.sha256(manifest_path.read_bytes()).hexdigest(),
        'study': 'Small advisory boundary retrieval pilot', 'cases': len(cases), 'unique_dependency_versions': len(deps),
        'systems': systems, 'predictions': predictions, 'timings': timings,
        'limitations': ['Sixteen correlated advisory/version cases from four advisories and three package names; not a representative security benchmark.',
            'Truth boundaries transcribed from upstream source records; source agreement evaluates retrieval/conformance, not new vulnerability discovery.',
            'Registry-only has no advisory detector; its unknown outputs indicate inapplicable capability, not an accuracy of zero.',
            'Three paired cold/warm repetitions; cold clears application JSON cache, not DNS/TLS/OS/CDN caches. Request reuse and external network variability remain.',
            'No validated lexical model, ROC/PR curves, model selection, SHAP or malware-classifier performance is claimed.']}
    (RESULTS / 'advisory_evaluation.json').write_text(json.dumps(output, indent=2) + '\n', encoding='utf-8')
    (RESULTS / 'advisory_scan_evidence.json').write_text(json.dumps(evidence, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    asyncio.run(main())
