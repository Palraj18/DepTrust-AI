"""Shared training/live lexical features with an independent frozen anchor vocabulary."""

import math
import re
from collections import Counter
from itertools import pairwise

from rapidfuzz.distance import JaroWinkler, Levenshtein

VERSION = "naming-features-1"
ANCHORS = {
    "PyPI": (
        "requests",
        "numpy",
        "pandas",
        "flask",
        "django",
        "fastapi",
        "scikit-learn",
    ),
    "npm": ("react", "lodash", "express", "axios", "typescript", "vite", "vue"),
}


def normalize(ecosystem, name):
    if (
        ecosystem not in ANCHORS
        or not isinstance(name, str)
        or not 1 <= len(name) <= 214
    ):
        raise ValueError("Unsupported ecosystem or invalid name length")
    if ecosystem == "PyPI":
        if not re.fullmatch(r"[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?", name):
            raise ValueError("Invalid Python distribution identity")
        return re.sub(r"[-_.]+", "-", name.lower())
    if name != name.lower() or not re.fullmatch(
        r"(?:@[a-z0-9][a-z0-9._-]*/)?[a-z0-9][a-z0-9._-]*", name
    ):
        raise ValueError("Invalid npm identity")
    return name


def family(ecosystem, name):
    name = normalize(ecosystem, name)
    if name.startswith("@"):
        return ecosystem + ":" + name.split("/")[0]
    tokens = re.split(r"[-_.]+", name)
    token = (
        tokens[1] if tokens[0] in {"py", "python"} and len(tokens) > 1 else tokens[0]
    )
    return ecosystem + ":" + token


def extract(ecosystem, name):
    name = normalize(ecosystem, name)
    leaf = name.split("/")[-1]
    tokens = re.split(r"[-_.]+", leaf)
    counts = Counter(leaf)
    n = len(leaf)
    refs = ANCHORS[ecosystem]
    return {
        "name_length": n,
        "entropy_bits": -sum(v / n * math.log2(v / n) for v in counts.values()),
        "digit_ratio": sum(c.isdigit() for c in leaf) / n,
        "separator_ratio": sum(c in "-_." for c in leaf) / n,
        "hyphen_count": leaf.count("-"),
        "underscore_count": leaf.count("_"),
        "token_count": len(tokens),
        "longest_token": max(map(len, tokens)),
        "unique_character_ratio": len(counts) / n,
        "vowel_ratio": sum(c in "aeiou" for c in leaf) / n,
        "adjacent_repeat_count": sum(a == b for a, b in pairwise(leaf)),
        "triple_repeat": int(bool(re.search(r"(.)\1\1", leaf))),
        "nearest_anchor_distance": min(Levenshtein.distance(leaf, ref) for ref in refs),
        "anchor_jaro_winkler": max(
            JaroWinkler.normalized_similarity(leaf, ref) for ref in refs
        ),
        "starts_py": int(leaf.startswith(("py", "python"))),
        "ends_utils": int(leaf.endswith(("utils", "helper", "tools"))),
        "scope_present": int(name.startswith("@")),
        "scope_length": len(name.split("/")[0]) if name.startswith("@") else 0,
        "ecosystem_npm": int(ecosystem == "npm"),
    }


FEATURES = tuple(extract("PyPI", "requests"))
