"""Live 1/10/50-name timing study; unpinned advisory coverage is deliberately absent."""
import asyncio
import json
from time import perf_counter

import httpx

from backend.app.config import Settings
from backend.app.models import ManualPackage, Strategy, utcnow
from backend.app.parsers import parse_manual
from backend.app.service import Scanner
from backend.app.upstream import SafeHTTP

from .acquire import RESULTS
from .metrics import percentile


async def main():
    registry = json.loads((RESULTS / 'registry_revalidation.json').read_text())
    names = sorted(item['name'] for item in registry['items'] if item['current_state'] == 'exists')[:50]
    if len(names) != 50:
        raise ValueError('Need 50 real observed names for this timing protocol')
    settings = Settings(_env_file=None, max_concurrency=4)
    timings, summary = [], []
    async with httpx.AsyncClient(timeout=10, trust_env=False, follow_redirects=False) as client:
        for strategy in Strategy:
            for size in [1, 10, 50]:
                deps = parse_manual([ManualPackage(ecosystem='PyPI', name=name) for name in names[:size]], settings)
                for repeat in range(3):
                    scanner = Scanner(SafeHTTP(client, settings), settings)
                    for cache in ['cold', 'warm']:
                        started = perf_counter()
                        report = await scanner.scan(deps, source_type='manual', source_text='public performance cohort', strategy=strategy, ai_generated_origin=False)
                        elapsed = (perf_counter() - started) * 1000
                        evidence = [ev for result in report.results for ev in result.registry.evidence]
                        timings.append({'strategy': strategy.value, 'dependencies': size, 'cache': cache, 'repeat': repeat,
                            'wall_ms': elapsed, 'partial': report.partial_failure,
                            'registry': report.summary.registry, 'advisory_scope': 'unversioned; no exact-version query',
                            'cached_evidence': sum(e.cached for e in evidence), 'evidence_count': len(evidence)})
                for cache in ['cold', 'warm']:
                    subset = [r for r in timings if r['strategy'] == strategy.value and r['dependencies'] == size and r['cache'] == cache]
                    summary.append({'strategy': strategy.value, 'dependencies': size, 'cache': cache, 'n': len(subset),
                        'p50_ms': percentile([r['wall_ms'] for r in subset], .5), 'p95_ms': percentile([r['wall_ms'] for r in subset], .95),
                        'partial_scans': sum(r['partial'] for r in subset)})
                print(strategy.value, size, 'names: paired timings recorded', flush=True)
    result = {'evaluated_at': utcnow().isoformat(), 'study': 'Unversioned PyPI manifest scaling pilot',
        'selection': 'First 50 alphabetically sorted currently-found candidates from the recorded registry observation study.',
        'names': names, 'timings': timings, 'summary': summary,
        'limitations': ['Three paired repetitions per tier/strategy, not a population performance guarantee.',
            'Unpinned names have no exact-version advisory query; this isolates metadata workload. Use the separate advisory pilot for OSV latency.',
            'Application-cold clears local JSON cache only. Shared HTTP client/DNS/TLS/CDN reuse and network variability remain.',
            'Partial scans and resource-budget effects are retained, not removed from timings.'],
        'max_concurrency': settings.max_concurrency}
    (RESULTS / 'scaling_latency.json').write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    asyncio.run(main())
