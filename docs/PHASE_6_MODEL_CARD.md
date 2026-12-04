# Model card: synthetic-naming-v1

- Target: generated naming variant (1) versus unaltered registry-listed reference (0).
- Intended use: experimental spelling/naming review, separate from authoritative security evidence.
- Prohibited interpretation: AI hallucination probability, malware probability, proof of safety, or automated installation/replacement decision.
- Model: RandomForestClassifier, 128 trees, max_depth=4, min_samples_leaf=3, balanced weights, random_state=42, one CPU job.
- Selection: validation balanced accuracy then F1; validation BA 0.610577. Frozen threshold 0.5; uncertain within ?0.1 or outside training feature ranges.
- Data: 1,110 synthetic-task samples, 370 original parents, 309 family groups; train807/validation156/test147; 19 fixed numeric features.
- Test: accuracy 0.544218; precision 0.754098; recall 0.469388; F1 0.578616; balanced accuracy 0.581633; ROC-AUC 0.643065; average precision 0.785071; Brier 0.238833.
- Explanations: real interventional Tree SHAP, positive-class probability units, training-only background32, checked holdout64; max additivity error 2.65e-09.
- Limitations: weak generalization; one curated cohort/generator/split; high uncertainty; source/family dependence may remain; no prospective real-world validation or independent calibration; registered references are not benign labels.
- Security: local trusted artifacts only, source hashes checked before joblib deserialization; no arbitrary model upload/path/training input; exact dependency and feature compatibility checks.
- Artifacts: `models/phase6-naming-v1/model.joblib`, `background.npz`, `metadata.json`; five validation-best candidate pipelines in `candidates/`. Local artifacts are intentionally ignored by Git; recoverable checkpoint and deterministic commands are in the handoff.
- Ownership: original experiment/generator; factual package-name seeds with source attribution in source_inventory.json. MIT upstream notice retained for Trend Micro-derived selection.

See [full technical report](PHASE_6_ML_REPORT.md) for split methodology, all model comparisons, limitations and source review.
