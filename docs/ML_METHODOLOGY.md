# ML methodology and validation decision

> Phase 6 update (0.6.0): an actual synthetic naming classifier and genuine SHAP are now integrated. Historical hallucination evaluation remains unsupported. See [Phase 6 report](PHASE_6_ML_REPORT.md) and [handoff](PHASE_6_HANDOFF.md); earlier results below retain their original scope.


The Phase 1 [protocol](../research/METHODOLOGY.md) was retained before inspecting final data. Its task is exploratory **name-only historical existence prediction**, not malware classification. Package identity and shared prompt families must remain disjoint across roughly 70/15/15 train/validation/test partitions; a meaningful holdout needs at least 20 distinct examples per class. A temporal test requires reliable collection times. Training, vectorization, reference construction and tuning must not inspect test data.

Both audited candidates fail the independent-data gate; see [audit](DATASET_AUDIT.md). No Dummy, Logistic Regression, Decision Tree or Random Forest was fitted. No model was selected, calibrated, serialized or deployed. Scikit-learn and SHAP were consequently not installed. Adding an unvalidated model would not improve an authoritative online existence check. This is a documented negative feasibility result, not a zero model score.

## Implemented preprocessing

`backend/researchlab/acquire.py` obtains bounded pinned JSONL/license/README text and verifies the dataset digest. `audit.py` verifies record counts, missing fields, label consistency and joint connected groups. Canonical candidate identity lowercases and collapses `[-_.]+` for PyPI-oriented grouping; this does not resolve import aliases or assign an ecosystem. Original spellings, prompt/model provenance and multiplicities are retained separately. No current registry status silently rewrites a historical label.

`features.py` implements 12 deterministic descriptive features: length, digit count/fraction, hyphens, underscores, dots, token count, longest token, unique-character fraction, character entropy, vowel fraction and nearest edit distance to seven fixed curated reference names. Inputs are bounded ASCII candidates; invalid inputs raise validation errors. These features are exported to [CSV](../research/results/lexical_features.csv), with [versioned definitions](../research/results/feature_config.json). No fitted transform, probability or feature importance is implied. The seven-name vocabulary is a curated reference, not a measured popularity ranking.

Registry status, metadata presence, releases, source label, model/prompt identity and advisory membership are excluded from predictive features because they leak existence or mix tasks. Available metadata remains appropriate for separately explained rules. There is no meaningful target for a supervised maliciousness model in these corpora.

## Deferred model protocol

After acquiring a separately adjudicated cohort with enough independent package/prompt groups, pre-register a seed (42), split hashes and task definition. Compare majority Dummy, scaled lexical Logistic Regression, bounded-depth Decision Tree and a small Random Forest. Fit preprocessing on training only; tune a small grid on grouped validation/CV; evaluate the final holdout once. Report class denominators, confusion matrices, coverage/abstentions, calibration only if measured, and grouped uncertainty intervals. Do not prefer RF merely because prior work used it.

Any future artifact must be generated locally with locked dependencies and a reviewed manifest/hash. The current application reads fixed-path JSON aggregates only and never deserializes pickle/joblib or discovers a model by filename. Missing/invalid research JSON has an honest unavailable state. Existing registry/advisory/rule scanning continues without a model. Current code has no ML-assisted strategy because no validated model exists.

Method references: [group-aware cross-validation](https://scikit-learn.org/stable/modules/cross_validation.html), [metrics and scoring](https://scikit-learn.org/stable/modules/model_evaluation.html), and the bounded [literature review](../research/LITERATURE_REVIEW.md). Combining registry verification and Random Forest is established prior work, particularly [Raj and Sahu, 2026](https://arxiv.org/abs/2608.23897).
