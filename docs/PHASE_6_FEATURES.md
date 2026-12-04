# Phase 6 feature engineering

Authoritative implementation: `backend/app/ml/features.py`, version naming-features-1. Train and live inference import the same extractor. No learned preprocessing occurs outside the fitted pipeline.

| Features | Definition / purpose |
|---|---|
| name_length, entropy_bits | Character count and empirical Shannon entropy |
| digit_ratio, separator_ratio | Digit and separator proportions |
| hyphen_count, underscore_count | Explicit punctuation patterns |
| token_count, longest_token | Separator-delimited token structure |
| unique_character_ratio, vowel_ratio | Repetition and alphabetic patterns |
| adjacent_repeat_count, triple_repeat | Actual adjacent repetitions |
| nearest_anchor_distance, anchor_jaro_winkler | RapidFuzz distance/similarity to fixed ecosystem anchors |
| starts_py, ends_utils | Fixed prefix/suffix indicators |
| scope_present, scope_length | Scoped npm identity structure |
| ecosystem_npm | Explicit ecosystem convention |

Exact formulas, handling of scoped identity and anchors are in the extractor, with the ordered feature names in dataset/model metadata. Missing registry identities are excluded at preparation; these numeric name features are fully defined for every supported nonempty identity, so no fabricated metadata imputation is needed.

Anchor families are withheld from the experiment. Similarity never uses the original parent of a synthetic row, or a full reference set containing held-out original names. Registry state, advisory IDs, timestamps, source IDs, generator operation and label are not features. These exclusions prevent direct target revelation.

Character n-grams were considered but not included in this small, interpretable 19-feature experiment: the bounded numeric extractor supports train/live parity and exact forest SHAP without a large sparse vocabulary. No claim is made that n-grams were experimentally ablated. Age, release frequency, maintainers, repositories, downloads and metadata completeness were not trained: synthetic names have no comparable observed metadata and missingness would reveal the generator label. Adding them would require a separately defined, matched metadata task.

Scaling is training-only for Logistic Regression/SVM. Trees use raw numeric features. Out-of-training-range values abstain at runtime, in addition to the fixed ?0.1 threshold band. This marginal-range check cannot detect all distribution shift. All features are descriptive; no individual pattern proves typosquatting intent.
