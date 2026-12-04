"""Descriptive historical-vs-current registry observation study, not accuracy truth."""
import asyncio
import json
from collections import Counter
from time import perf_counter

import httpx

from backend.app.config import Settings
from backend.app.models import ManualPackage, Strategy, utcnow
from backend.app.parsers import parse_manual
from backend.app.service import Scanner
from backend.app.upstream import SafeHTTP

from .acquire import RESULTS


async def main():
    observations = json.loads((RESULTS / 'observations.json').read_text(encoding='utf-8'))
    eligible = [row for row in observations if not row['reference_review_required']]
    settings = Settings(_env_file=None, max_concurrency=4)
    items, timings = [], []
    async with httpx.AsyncClient(timeout=10, follow_redirects=False, trust_env=False,
                                  headers={'User-Agent': 'DepTrust-AI/0.5 research metadata audit'}) as client:
        scanner = Scanner(SafeHTTP(client, settings), settings)
        for offset in range(0, len(eligible), 80):
            batch = eligible[offset:offset + 80]
            inputs = [ManualPackage(ecosystem='PyPI', name=row['canonical_name']) for row in batch]
            dependencies = parse_manual(inputs, settings)
            start = perf_counter()
            report = await scanner.scan(dependencies, source_type='manual', source_text=json.dumps([x.name for x in inputs]),
                                         strategy=Strategy.registry_only, ai_generated_origin=False)
            elapsed = (perf_counter() - start) * 1000
            by_name = {result.dependency.name: result for result in report.results}
            for row in batch:
                result = by_name[row['canonical_name']]
                items.append({'name': row['canonical_name'], 'candidate_ecosystem': 'PyPI',
                    'source_reported_missing': row['source_reported_missing'], 'current_state': result.registry.state,
                    'error': result.registry.error, 'evidence': [e.model_dump(mode='json') for e in result.registry.evidence],
                    'adjudicated_hallucination': False})
            timings.append({'batch_offset': offset, 'names': len(batch), 'elapsed_ms': elapsed,
                            'partial_failure': report.partial_failure})
            print(f'Observed {len(items)}/{len(eligible)} candidate names; no package code downloaded.')
    table = {label: dict(Counter(r['current_state'] for r in items if r['source_reported_missing'] is missing))
             for label, missing in [('historically_missing', True), ('historically_not_flagged', False)]}
    output = {'verified_at': utcnow().isoformat(), 'study': 'historical claim/current PyPI-candidate observation concordance',
              'eligible': len(eligible), 'excluded_for_reference_review': len(observations) - len(eligible),
              'current_counts': dict(Counter(r['current_state'] for r in items)), 'historical_current_table': table,
              'batch_timings': timings, 'items': items,
              'limitations': ['Ecosystem candidates are not independently adjudicated distribution identities.',
                'Historical absence and present registration can differ; this is not detector accuracy or hallucination prevalence.',
                'Source collection dates and historical registry snapshots are unavailable.',
                'Excluded aliases/stdlib/cross-ecosystem candidates need human review; remaining candidates can still be ambiguous.']}
    (RESULTS / 'registry_revalidation.json').write_text(json.dumps(output, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({k: v for k, v in output.items() if k not in {'items', 'batch_timings'}}, indent=2))


if __name__ == '__main__':
    asyncio.run(main())
