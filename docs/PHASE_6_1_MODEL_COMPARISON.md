# Phase 6.1 model comparison

Version 0.6.1, 4 December 2026. The active model remains synthetic-naming-v1. All results concern generator-origin naming classification, not real hallucination, maliciousness or safety.

## Selection and controls

A predeclared protocol fixes seed6101, a 30-minute CPU budget, one thread, 4,000 TF-IDF terms, 2 configurations per algorithm and 3-fold StratifiedGroupKFold inside the 4,272 training rows. ParameterSampler uses a fixed seed over bounded C/depth/leaves choices. No additional Optuna dependency is needed. Vectorizers/scalers fit inside every fold; tree models use numeric features, Logistic Regression/Linear SVM use hybrid sparse features. RBF SVM uses an explicit uncalibrated sigmoid link rather than ungrouped internal SVC probability calibration.

48 configuration-fold fits compare Logistic Regression, Random Forest, Extra Trees, XGBoost, RBF SVM, Linear SVM, LightGBM and CatBoost. Each algorithm's best configuration is fitted on training data only and saved. Mean grouped-CV balanced accuracy selects the initial winner. Independent validation compares ensembles; a2-point validation gain is required to justify added complexity. No ensemble clears that gate. Stacking's meta-classifier is trained exclusively on base predictions generated while the entire target family was held out. These are training OOF features; ensemble scoring occurs on independent validation families, not optimistic in-sample meta predictions.

Sigmoid calibration fits516 rows /147 independent calibration families. A distinct510-row /148-family validation set chooses whether calibration improves Brier score and selects a threshold from0.30?0.80 at0.02 increments. Calibration and threshold fitting never use final test rows. The selected complete model is Linear SVM C=1 plus character TF-IDF/33 numeric features, followed by sigmoid calibration; threshold0.72. The fitted classifier uses4,033 transformed features. The vocabulary is frozen from training only.

## Individual raw-model comparison

These rows use each raw model at threshold0.5. The calibrated, threshold-selected candidate has its own result below; those functions must not be conflated.

| Algorithm | Representation | CV BA | Test BA | Accuracy | Precision | Recall | F1 | MCC | ROC-AUC | AP |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Linear SVM | hybrid | 0.6738 | 0.6853 | 0.6867 | 0.8122 | 0.6894 | 0.7458 | 0.3525 | 0.7551 | 0.8566 |
| Logistic Regression | hybrid | 0.6673 | 0.6911 | 0.6713 | 0.8351 | 0.6316 | 0.7193 | 0.3604 | 0.7505 | 0.8638 |
| LightGBM | numeric | 0.6417 | 0.6288 | 0.6220 | 0.7761 | 0.6085 | 0.6822 | 0.2430 | 0.6869 | 0.8218 |
| Extra Trees | numeric | 0.6382 | 0.6328 | 0.6443 | 0.7686 | 0.6674 | 0.7145 | 0.2536 | 0.7037 | 0.8292 |
| Random Forest | numeric | 0.6355 | 0.6339 | 0.6474 | 0.7684 | 0.6744 | 0.7183 | 0.2563 | 0.6985 | 0.8267 |
| SVM RBF | numeric | 0.6355 | 0.6299 | 0.6166 | 0.7813 | 0.5901 | 0.6724 | 0.2450 | 0.6919 | 0.8201 |
| XGBoost | numeric | 0.6347 | 0.6334 | 0.6251 | 0.7807 | 0.6085 | 0.6840 | 0.2517 | 0.6955 | 0.8295 |
| CatBoost | numeric | 0.6310 | 0.6253 | 0.6251 | 0.7696 | 0.6247 | 0.6896 | 0.2371 | 0.6898 | 0.8232 |

The Linear SVM has the highest original grouped-CV mean0.6738. Some dual-solver CV and reduced learning-curve fits reached5,000 iterations. This warning is disclosed rather than suppressed. The full selected model converged in212 iterations. A training-only primal-solver confirmation (same C=1, no test/threshold changes) converged in26?35 iterations/fold, with mean CV BA0.6745. It does not replace the frozen artifact or silently alter the original measurements. See convergence_audit.json. A fresh full-fit clone reproduces the stored selected model exactly (maximum probability delta0).

## Calibrated candidate and comparable frozen baseline

On the new1,299-row /369-family holdout:

| Metric | Selected candidate |
|---|---:|
| Accuracy |0.632025|
| Balanced accuracy |0.677829|
| Precision |0.854015|
| Recall |0.540416|
| F1 |0.661952|
| MCC |0.339489|
| ROC-AUC |0.755100|
| Average precision (PR-AUC convention) |0.856641|
| False-positive rate |0.184758|
| False-negative rate |0.459584|
| Brier |0.184220|
| Expected calibration error,10 equal-width bins |0.030792|

Confusion matrix, rows actual original/generated and columns predicted original/generated: `[[353,80],[398,468]]`. BA95% interval:0.6593?0.6973 (500 family-cluster bootstrap replicates). Frozen Phase 6 BA on **the same new rows**:0.563510; paired improvement interval0.09245?0.14042. npm BA0.6834; PyPI BA0.6724. Bootstrap resamples whole family clusters, retaining related originals/variants together. This is one experimental cohort, not a population guarantee. Ordinary accuracy remains below the majority-class baseline's66.7%; balanced accuracy is the selection objective.

On1,248 rows combining unseen prefix/token-replacement variants and held-out originals, BA is only0.473265. This fails the predeclared0.55 generalization gate. The candidate is **not promoted**, despite improving in-distribution performance. Phase 6 remains active; there is no post-test switch to a different algorithm. Known Phase 6 test results for both models are saved separately as exploratory benchmark reuse, never independent evidence or tuning input.

Validation Brier improves from0.196846 raw to0.184047 calibrated. Sigmoid is retained; calibration is specific to this synthetic cohort. Score-band coverage outside threshold?0.1 is63.51% before additional marginal feature-range abstention. This is not independent calibration of malware/security risk.

## Ablations and ensemble results

- Fixed Logistic Regression /legacy: grouped CV BA0.6032.
- Fixed Logistic Regression /numeric: grouped CV BA0.6282.
- Fixed Logistic Regression /no_similarity: grouped CV BA0.6283.
- Fixed Logistic Regression /text: grouped CV BA0.6503.
- Fixed Logistic Regression /hybrid: grouped CV BA0.6673.

- soft ensemble: validation BA0.6765; retained=False.
- hard ensemble: validation BA0.6853; retained=False.
- stacking ensemble: validation BA0.6882; retained=False.

Ablations compare legacy19 numeric, advanced33 numeric, advanced without anchor similarities, character TF-IDF only and hybrid. They use the same training-fold groups and fixed Logistic Regression C=1, and do not select a new test winner. Learning curves use25%/50%/100% of training families on one fixed CV fold; they are descriptive and retain the disclosed original dual-solver limitations.

## Artifacts

`research/phase6_1/`: protocol.json, cv_manifest.json, frozen_selection.json, tuning.json, evaluation.json, model_comparison.csv, ablation.json, ensembles.json, oof_provenance.json, calibration.json, learning_curve.json, convergence_audit.json, test_predictions.json, error_analysis.json, known_phase6_benchmark.json and runtime_latency.json. PNG/SVG plots cover comparison, confusion, ROC, PR, calibration, ablation and learning curves. No evaluation dataset is silently relabeled as malware truth.
