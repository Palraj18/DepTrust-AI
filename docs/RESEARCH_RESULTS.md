# Recorded research results

All numbers below come from [versioned JSON/CSV artifacts](../research/results/). No generated model accuracy or fabricated class label is included.

- **Initial corpus:** 1,400 records; 408 normalized names; 117 source-missing and 291 not-flagged names; one connected package/prompt group. No valid planned independent split.
- **Supplementary corpus:** 3,669 rows, 3,260 labeled rows, 464 names. Largest joint component 445; only 19 names outside it. All labeled target values correspond exactly to 200/404 status. It did not resolve the data gate.
- **Current registry observations:** 397 PyPI candidates, 297 found, 77 corroborated absent, 23 uncertain; 11 references excluded for review. Among historically missing candidates: 21 found now, 77 absent, 16 uncertain. Among not-flagged candidates: 276 found, seven uncertain. This is not historical label adjudication or classifier accuracy.
- **Specific-advisory pilot:** 16 source-boundary cases across 13 dependency versions. Registry+OSV and hybrid each produced eight true positives, eight true negatives, zero false positives/negatives and no abstentions. Registry-only has no advisory detector and is inapplicable. This is a deliberately small source-agreement pilot, not general security accuracy.
- **Controlled checks:** 36/36 expected outcomes across 12 synthetic evidence states and three strategies. Explanation fields are complete; no claim of human-rated explanation quality.
- **Timing:** 18 advisory-manifest paired timing samples and 54 metadata scaling samples. See [evaluation](MODEL_EVALUATION.md) for p50/p95, workload, cache conditions and limitations.
- **ML/XAI:** no trained/selected/deployed model; no SHAP, permutation importance, classifier confidence, ROC-AUC or PR-AUC. Validated evidence/rule explanations remain available.

![Historical source labels and current observations](../research/results/figures/dataset_and_registry.png)

![Strategy timing and source-boundary decisions](../research/results/figures/strategy_pilot.png)

These standalone Matplotlib figures also have SVG versions. Regenerate using `.\.venv\Scripts\python.exe -m backend.researchlab.figures`. No chart uses random or hardcoded invented values. The research frontend fetches the aggregate endpoint and presents the same scope and caveats.

The contribution is an implemented and evaluated evidence-aware workflow: distinct facts, exact-version scope, honest unknowns, traceable rules and explicit ML unavailability under a failed data gate. Combining registry verification and Random Forest is prior work, not a novelty claim. The advisory pilot found **no detection improvement** from adding metadata rules to OSV on its specific task; that result is retained rather than concealed.
