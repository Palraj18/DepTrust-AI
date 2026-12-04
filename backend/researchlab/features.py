"""Name-only features; registry outputs, source labels and missingness are excluded."""
import math
import re
from collections import Counter

REFERENCE_NAMES = ('requests', 'numpy', 'pandas', 'flask', 'django', 'fastapi', 'scikit-learn')
FEATURE_VERSION = 'lexical-audit-1'


def edit_distance(left: str, right: str) -> int:
    previous = list(range(len(right) + 1))
    for i, a in enumerate(left, 1):
        current = [i]
        for j, b in enumerate(right, 1):
            current.append(min(current[-1] + 1, previous[j] + 1, previous[j - 1] + (a != b)))
        previous = current
    return previous[-1]


def extract_features(name: str) -> dict[str, float | int]:
    if not isinstance(name, str) or not 1 <= len(name) <= 214 or not re.fullmatch(r'[A-Za-z0-9._-]+', name):
        raise ValueError('Expected a bounded ASCII distribution-name candidate')
    lower = name.lower()
    tokens = [t for t in re.split(r'[-_.]+', lower) if t]
    counts = Counter(lower)
    return {
        'length': len(name), 'digit_count': sum(c.isdigit() for c in name),
        'digit_fraction': sum(c.isdigit() for c in name) / len(name),
        'hyphen_count': name.count('-'), 'underscore_count': name.count('_'), 'dot_count': name.count('.'),
        'token_count': len(tokens), 'longest_token': max(map(len, tokens), default=0),
        'unique_fraction': len(counts) / len(name),
        'entropy_bits': -sum((n / len(name)) * math.log2(n / len(name)) for n in counts.values()),
        'vowel_fraction': sum(c in 'aeiou' for c in lower) / len(name),
        'nearest_reference_distance': min(edit_distance(lower, r) for r in REFERENCE_NAMES),
    }
