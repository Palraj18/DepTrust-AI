# Explainability and unavailable ML

> Phase 6 update (0.6.0): an actual synthetic naming classifier and genuine SHAP are now integrated. Historical hallucination evaluation remains unsupported. See [Phase 6 report](PHASE_6_ML_REPORT.md) and [handoff](PHASE_6_HANDOFF.md); earlier results below retain their original scope.


The application provides traceable explanations without pretending there is a fitted AI model. Registry evidence, exact-version OSV evidence and deterministic metadata rules are separate sources. Each finding retains source, timestamp, URL when available, digest/cache context, rule ID, explanation, confidence limitation and recommended action.

The metadata index remains `metadata-rules-1`: recent earliest-observed release, a single listed release and one-edit similarity to a small curated vocabulary contribute human-chosen weights. It excludes advisory verdicts and is not a probability. Missing required inputs make the combined index unavailable; known individual contributions remain visible. Registry existence never proves safety, and age/similarity never proves malicious intent.

The research pipeline exports descriptive lexical features, but no global model importance, individual ML contribution, SHAP value, calibrated confidence or model prediction is available. Neither SHAP nor permutation importance has a legitimate fitted model to explain here. They were not installed or fabricated. The scanner, result page, explainability page and research page explicitly state that no ML contributed.

All **36 constructed conformance checks** verify explanation fields and expected independent facts. This is field/logic completeness, not an expert rubric evaluation, causal explanation or user study. No participants, inter-rater agreement or explanation-quality score are claimed.

Future model-specific explanations require a locally trained validated artifact, documented background/reference population, output scale and held-out performance. Logistic coefficients or permutation importance may be sufficient before considering SHAP. Feature importance would explain a prediction, not establish malicious behavior. See [ML methodology](ML_METHODOLOGY.md) and [evaluation](MODEL_EVALUATION.md).
