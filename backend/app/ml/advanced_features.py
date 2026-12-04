"""Versioned numeric and training-fitted sparse features shared by research/live use."""

import re
from collections import Counter
from functools import lru_cache
from itertools import pairwise
from os.path import commonprefix

import numpy as np
from rapidfuzz.distance import JaroWinkler, Levenshtein
from sklearn.base import BaseEstimator, TransformerMixin
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.preprocessing import StandardScaler

from .features import ANCHORS, FEATURES, extract, normalize

VERSION = "naming-features-2"
EXTRA = (
    "normalized_anchor_distance",
    "anchor_prefix_overlap",
    "anchor_suffix_overlap",
    "anchor_character_overlap",
    "vowel_transition_ratio",
    "digit_transition_ratio",
    "max_character_frequency",
    "consonant_run",
    "numeric_token",
    "short_token_ratio",
    "leading_digit",
    "trailing_digit",
    "separator_run",
    "name_token_length_std",
)
ADVANCED_FEATURES = (*FEATURES, *EXTRA)


@lru_cache(maxsize=16384)
def numeric_features(ecosystem, name):
    name = normalize(ecosystem, name)
    leaf = name.split("/")[-1]
    n = len(leaf)
    anchors = ANCHORS[ecosystem]
    nearest = max(anchors, key=lambda a: JaroWinkler.normalized_similarity(leaf, a))
    tokens = re.split(r"[-_.]+", leaf)
    count = Counter(leaf)
    prefix = len(commonprefix([leaf, nearest]))
    suffix = len(commonprefix([leaf[::-1], nearest[::-1]]))
    vowels = set("aeiou")
    result = extract(ecosystem, name)
    result.update(
        {
            "normalized_anchor_distance": min(
                Levenshtein.normalized_distance(leaf, a) for a in anchors
            ),
            "anchor_prefix_overlap": prefix / max(n, len(nearest)),
            "anchor_suffix_overlap": suffix / max(n, len(nearest)),
            "anchor_character_overlap": len(set(leaf) & set(nearest))
            / len(set(leaf) | set(nearest)),
            "vowel_transition_ratio": sum(
                (a in vowels) != (b in vowels) for a, b in pairwise(leaf)
            )
            / max(1, n - 1),
            "digit_transition_ratio": sum(
                a.isdigit() != b.isdigit() for a, b in pairwise(leaf)
            )
            / max(1, n - 1),
            "max_character_frequency": max(count.values()) / n,
            "consonant_run": max(
                (len(x) for x in re.findall("[bcdfghjklmnpqrstvwxyz]+", leaf)),
                default=0,
            ),
            "numeric_token": float(any(x.isdigit() for x in tokens)),
            "short_token_ratio": sum(len(x) <= 2 for x in tokens) / len(tokens),
            "leading_digit": float(leaf[0].isdigit()),
            "trailing_digit": float(leaf[-1].isdigit()),
            "separator_run": float(bool(re.search("[-_.]{2,}", leaf))),
            "name_token_length_std": float(np.std([len(x) for x in tokens])),
        }
    )
    return result


class NumericFeatures(TransformerMixin, BaseEstimator):
    def __init__(self, mode="all"):
        self.mode = mode

    def fit(self, X, y=None):
        self.feature_names_ = list(
            ADVANCED_FEATURES
            if self.mode == "all"
            else FEATURES
            if self.mode == "legacy"
            else [
                f
                for f in ADVANCED_FEATURES
                if not any(w in f for w in ["anchor", "distance"])
            ]
        )
        return self

    def transform(self, X):
        values = [numeric_features(r["ecosystem"], r["name"]) for r in X]
        return np.asarray(
            [[v[f] for f in self.feature_names_] for v in values], dtype=float
        )

    def get_feature_names_out(self, input_features=None):
        return np.asarray(self.feature_names_, dtype=object)


class NameText(TransformerMixin, BaseEstimator):
    def fit(self, X, y=None):
        return self

    def transform(self, X):
        return [normalize(r["ecosystem"], r["name"]) for r in X]

    def get_feature_names_out(self, input_features=None):
        return np.asarray(["name"], dtype=object)


def representation(kind="numeric", ngram_range=(2, 4)):
    numeric = Pipeline(
        [("extract", NumericFeatures()), ("scale", StandardScaler(with_mean=False))]
    )
    text = Pipeline(
        [
            ("names", NameText()),
            (
                "tfidf",
                TfidfVectorizer(
                    analyzer="char",
                    ngram_range=ngram_range,
                    min_df=2,
                    max_features=4000,
                    sublinear_tf=True,
                ),
            ),
        ]
    )
    if kind == "numeric":
        return NumericFeatures()
    if kind == "legacy":
        return NumericFeatures("legacy")
    if kind == "no_similarity":
        return NumericFeatures("no_similarity")
    if kind == "text":
        return text
    if kind == "hybrid":
        return FeatureUnion([("lexical", numeric), ("characters", text)])
    raise ValueError("Unknown representation")
