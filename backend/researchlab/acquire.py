"""Acquire only the reviewed small, pinned text dataset and its MIT notice."""
import hashlib
import json

import httpx

from backend.app.config import ROOT
from backend.app.models import utcnow

REVISION = '92cc9f6ad9aa77daae858865c1df1edaa67df8ab'
BASE = f'https://raw.githubusercontent.com/trendmicro/slopsquatting/{REVISION}/'
DATA_SHA256 = '54e487fbe4fea9feffa6b6660c5e23a6ed58fd7b5539db981a545d5347dced74'
DATA_DIR = ROOT / 'datasets/trendmicro'
RESULTS = ROOT / 'research/results'


def main():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    RESULTS.mkdir(parents=True, exist_ok=True)
    files = []
    with httpx.Client(timeout=30, follow_redirects=False, trust_env=False) as client:
        for name in ['slopsquatting.jsonl', 'LICENSE.MD', 'README.MD']:
            url = BASE + name
            with client.stream('GET', url) as response:
                response.raise_for_status()
                data = bytearray()
                for chunk in response.iter_bytes():
                    data.extend(chunk)
                    if len(data) > 4 * 1024 * 1024:
                        raise ValueError('Reviewed text acquisition byte limit exceeded')
            digest = hashlib.sha256(data).hexdigest()
            if name == 'slopsquatting.jsonl' and digest != DATA_SHA256:
                raise ValueError('Pinned dataset digest differs from Phase 1 provenance')
            (DATA_DIR / name).write_bytes(data)
            files.append({'path': name, 'url': url, 'bytes': len(data), 'sha256': digest})
    manifest = {'source': 'Trend Micro Slopsquatting', 'revision': REVISION, 'license': 'MIT',
                'acquired_at': utcnow().isoformat(), 'files': files,
                'storage': 'Raw text is ignored under datasets/; no package code is acquired or executed.'}
    (RESULTS / 'dataset_provenance.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    # Retain the exact upstream notice alongside redistributed small aggregates.
    (RESULTS / 'TRENDMICRO_LICENSE.txt').write_bytes((DATA_DIR / 'LICENSE.MD').read_bytes())
    print(json.dumps(manifest, indent=2))


if __name__ == '__main__':
    main()
