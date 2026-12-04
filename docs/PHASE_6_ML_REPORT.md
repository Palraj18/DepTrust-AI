# Phase 6 technical completion report

Version 0.6.0 ? 4 December 2026 ? local development only.

## Delivered behavior

Hybrid scans now add a real, independently presented naming-model assessment and actual SHAP explanations. npm/PyPI existence and exact-version checks, OSV vulnerability evidence, reported-malicious evidence and metadata rules retain their original meanings and priority. The model cannot lower a confirmed finding or change the evidence summary. All four scan modes use the shared completion path; registry-only and registry-plus-advisories strategies remain independent baselines.

Package drawers and the existing explainability view show model version, synthetic-class output, uncertainty, recommendations and expandable SHAP. The existing research page includes actual five-model comparisons, confusion matrix, error rates, Brier score, dataset information and global SHAP importance. The waterfall supports top 3/6/10/all factors, signed cumulative bars, remaining-factor aggregation and keyboard interaction. No new sidebar page was introduced. Heavy charts remain lazy-loaded.

## Audit and preservation

Phase 1?5 code, reports, immutable private-history storage and Phase 4.1 responsive fixes were inspected before implementation. Existing Phase 5 source state was checkpointed at `.git/deptrust-checkpoints/before-phase6.zip`. Git has no committed baseline: existing source files are untracked, so phase changes are documented by paths and this checkpoint rather than a misleading committed diff. No existing changes were reset.

Supabase Auth, profile/password flows, user-JWT ownership reads/deletes, verified service-writer persistence, immutable JSON reports and RLS remain intact. Optional `results[].ml` fits the existing report JSONB; no DDL or ownership-policy changes were necessary. Already saved reports are not rewritten on persistence retry. Old reports have no new retrospective prediction. JSON/CSV exports include stored model version, output and actual SHAP contributions when present.

## Data sources and scientific boundary

Historical Trend Micro: 1,400 observations, 408 names, one joint package/prompt connected component. Names Can Hurt: 3,260 labelled rows, 464 names and a dominant 445-name component. These do not support the planned independent historical hallucination experiment. Those audits remain available; Phase 6 does not relabel them as malware truth.

The alternative task is **generator-created naming variants versus unaltered registry-listed references**. Class 0 does not mean benign, and class 1 does not mean an observed hallucination, intentional typosquat or malware. A generated variant may itself be registered. Source selection uses MIT-licensed Trend Micro name facts plus an original curated npm list, followed by bounded current registry checks. No upstream package code or descriptions are redistributed. The original deterministic generator produces deletion, repetition, transposition and substitution variants. See [source inventory](../research/phase6/source_inventory.json) and [source review](../research/phase6/alternative_source_review.json).

464 identities were requested; 394 were confirmed present and 70 uncertain checks were excluded. Excluding fixed-anchor families and requiring usable generated pairs yields **1,110 samples from 370 parents and 309 family groups**. Two synthetic identity collisions were excluded. Exact names are unique; missing/uncertain registry identities are not imputed. Normalization uses PEP 503 for PyPI and validated lowercase/scoped npm syntax.

| Split | Samples | Original / generated | Families | PyPI / npm |
|---|---:|---:|---:|---:|
| Train | 807 | 269 / 538 | 216 | 603 / 204 |
| Validation | 156 | 52 / 104 | 46 | 126 / 30 |
| Test | 147 | 49 / 98 | 47 | 108 / 39 |

Family grouping uses normalized leading prefixes, the next token after generic Python prefixes, and whole npm scopes. Originals and all variants retain their parent's family. GroupShuffleSplit seeds 42 and 43 produce frozen splits. Name, family and fixed-anchor-family overlap checks are all zero. Grouping is conservative but heuristic: it does not prove that all semantic or lexical dependence has been eliminated. The dataset hash is `a430a688f5d36cc2e48ef01aab44dfd281bd0e95319ad83e724c151d6e122bd2`.

The [USENIX GitHub README](https://github.com/Spracks/PackageHallucination) explicitly withholds detailed hallucinated-name/per-prompt results. The [Zenodo record/API](https://zenodo.org/records/14676377) exposes one 9,934,802,766-byte CC-BY-4.0 archive, without independent small labelled files; only metadata was fetched. The archive was **not downloaded**. OpenSSF/OSV reports remain separate malicious-package evidence; combining them with current registry existence would create a mismatched target without a validated benign cohort. No external typosquatting corpus with independently established reuse rights and labels was incorporated.

## Features, fitting and selection

19 deterministic lexical/scoped features are shared byte-for-byte between training and inference; see [feature documentation](PHASE_6_FEATURES.md). Registry status, advisory IDs, source IDs, missing metadata and own-parent edit distance are excluded. Fixed small anchor vocabularies are defined before fitting, and their families are excluded from the dataset. Test/reference parents are not silently added to the anchor vocabulary. Scalers fit only training samples. Training-range bounds trigger runtime uncertainty for extrapolative values; these bounds are not a complete out-of-distribution detector.

Five CPU algorithms were actually fitted, with two modest configurations each. Logistic Regression and SVM use StandardScaler; tree ensembles use numeric features directly. Class weights or training-derived scale_pos_weight address the 1:2 original/generated ratio. Thresholds 0.3?0.7 are selected on validation balanced accuracy, then F1. No test data is used for hyperparameter, threshold or model selection. Random Forest with 128 trees, depth 4 and minimum leaf size 3 wins validation at **61.06% balanced accuracy**, threshold 0.5. A fresh training-only refit reproduces predictions exactly (maximum delta 0).

## Actual held-out results

| Algorithm | Validation BA | Test BA | Accuracy | Precision | Recall | F1 | ROC-AUC | AP |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Extra Trees | 0.5865 | 0.6224 | 0.5850 | 0.7937 | 0.5102 | 0.6211 | 0.6436 | 0.7743 |
| Logistic Regression | 0.5913 | 0.5816 | 0.4626 | 0.8800 | 0.2245 | 0.3577 | 0.6328 | 0.7824 |
| Random Forest **selected** | 0.6106 | 0.5816 | 0.5442 | 0.7541 | 0.4694 | 0.5786 | 0.6431 | 0.7851 |
| Support Vector Machine | 0.5000 | 0.5000 | 0.6667 | 0.6667 | 1.0000 | 0.8000 | 0.3543 | 0.5977 |
| XGBoost | 0.5865 | 0.5918 | 0.5850 | 0.7467 | 0.5714 | 0.6474 | 0.6601 | 0.7827 |
| Majority (non-ML) | ? | 0.5000 | 0.6667 | 0.6667 | 1.0000 | 0.8000 | 0.5000 | 0.6667 |
| Fixed naming rules (non-ML) | ? | 0.5000 | 0.3333 | 0.0000 | 0.0000 | 0.0000 | 0.5000 | 0.6667 |

The Extra Trees holdout result exceeds the selected forest, but changing winners after seeing that test would invalidate model selection. Random Forest remains frozen as the validation winner. The majority baseline has higher ordinary accuracy and F1 because generated samples are the majority; these metrics alone do not justify a detector. The selected model's balanced accuracy is only **58.16%**; generalization is weak. No significance or real-world detection claim is made.

Selected confusion matrix (rows actual original/generated, columns predicted original/generated): `[[34, 15], [52, 46]]`. False-positive rate **30.61%**; false-negative rate **53.06%**; Brier score **0.2388**. Average precision is the reported PR-AUC convention, not trapezoidal integration. Only **12.24%** of held-out scores lie outside the threshold ?0.1 abstention band; this is score-band coverage before the additional live feature-range abstention. No independently calibrated security probabilities are claimed.

Full per-configuration validation metrics, held-out probabilities, curves and timings are in [evaluation.json](../research/phase6/evaluation.json), [prediction ledger](../research/phase6/test_predictions.json) and [CSV comparison](../research/phase6/model_comparison.csv). Confusion, comparison and precision-recall plots are saved as PNG and SVG.

## Genuine SHAP

The selected forest uses TreeExplainer with interventional background, probability output and 32 randomly selected training-only rows. Global importance/beeswarm use 64 held-out rows, not a claimed full-population explanation. Maximum checked error in `base + sum(contributions) = positive-class probability` is **2.65e-09**. The illustrative waterfall uses the highest-scored of those 64 rows (`sse-starlette`), an explicitly selected illustration rather than a representative result. Live inference computes contributions for the actual submitted identity and validates additivity within 1e-5.

[Beeswarm](../research/phase6/shap_beeswarm.png) ? [waterfall](../research/phase6/shap_waterfall.png) ? [global values](../research/phase6/shap_global.json) ? [local example](../research/phase6/shap_local_example.json). SHAP explains this fitted model relative to its training background. It is not causal proof or independent evidence of maliciousness. Correlated lexical features and the small background limit attribution stability.

## API, security and performance

Public aggregate GET endpoints: `/api/v1/ml/status`, `/info`, `/evaluation`, `/importance`. Authenticated POST endpoints: `/api/v1/ml/predict` and `/explain`, accepting only ecosystem/name. See [API contract](API_CONTRACT.md) and [OpenAPI](openapi.json). Versioned input/output validation rejects arbitrary model paths and extra fields. Missing, tampered or incompatible artifacts produce explicit unavailable results; authoritative evidence still works.

The loader verifies SHA-256 against the source trust manifest **before deserializing** verified immutable bytes. Artifacts are bounded to 8 MiB each, library versions and feature schema are checked, NPZ disallows pickle, and startup performs real SHAP consistency checks. Joblib is unsafe for untrusted input; these checks are not protection against a compromised source checkout or malicious authorized retraining. No remote upload/training endpoint exists.

Inference/SHAP share two admitted jobs per process, with no unbounded queue. Direct authenticated inference allows 30 requests/account/minute; account buckets and the 512-entry cache are bounded. Hybrid enrichment caps at 100 identities and explicitly marks any remainder unavailable. SHAP/model access is serialized per model for thread safety; cached results are copied to prevent mutation. Deployment would require shared rate limits across workers. No private source is sent to an AI service, and scanned dependencies are never executed or installed.

Runtime wall-clock measurements: 20 unique identities, serial, warm Python imports, fresh model object; cached repetitions measured separately. Median/p95 prediction **5.717/6.486 ms**; with SHAP **7.565/18.758 ms**; cached prediction **0.017/0.029 ms**, cached explanation **0.063/0.080 ms**. These are local service timings, not network SLAs; raw measurements and startup time are in [runtime_latency.json](../research/phase6/runtime_latency.json). Scan processing duration includes ML enrichment. Training-loop batch latency and SHAP batch timings are recorded separately in model metadata/evaluation.

## Tests, screenshots and files

See [handoff](PHASE_6_HANDOFF.md) and [test index](PHASE_6_TESTING.md) for final counts and commands. ML tests exercise family/name/anchor leakage, normalization, training-only background, exact refit reproduction, actual SHAP, cache isolation, artifact rejection, unsupported/OOD behavior, authorization, capacity rejection, evidence preservation, stored snapshots and CSV exports. Live two-account checks preserve ownership isolation; no confirmation/reset email delivery was tested.

Principal new paths: `backend/app/ml/` (features, trusted loader/runtime, SHAP, routes, manifest), `backend/researchlab/phase6/` (acquire/prepare/train/figures), `backend/tests/test_ml.py`, `frontend/src/api/ml.js`, `frontend/src/components/results/{MLAssessment,ModelDashboard}.jsx`, `frontend/src/components/charts/ShapWaterfall.jsx`, `frontend/src/tests/ml.test.jsx`, `frontend/e2e/ml.spec.js`, `research/phase6/`, and Phase 6 technical docs. Existing main/models/private persistence/report export, scanner/results/explainability/research pages, study chart, frontend tests, versions and dependency manifests were updated.

## Limitations and next steps

This is an experimental synthetic naming classifier, not a validated hallucination/malware detector. The small curated cohort, one generator, one frozen split, heuristic grouping, few npm test samples, weak holdout performance, high uncertainty, uncalibrated probabilities and absence of prospective real-world labels prevent operational automation. Current registry observations are temporal facts, not historical adjudication or benign labels. Metadata-based learning, n-gram expansions, production deployment and human explanation-quality studies are not completed claims.

Next: obtain independently licensed, adjudicated real naming-confusion examples and a matched negative cohort; pre-register a fresh external or temporal evaluation; compare generator types and repeated grouped splits without tuning on this frozen test; independently calibrate only after suitable validation data exists. Replace deprecated SVC probability handling before a future sklearn upgrade. Keep the naming component informational and require authoritative registry/advisory review.


Official documentation reviewed: [SHAP TreeExplainer](https://shap.readthedocs.io/en/latest/generated/shap.TreeExplainer.html), [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), and the [Supabase changelog](https://supabase.com/changelog.md). No relevant Auth/RLS schema upgrade was necessary for this JSON-only enrichment.


Final verification: **160 backend +3 public-live +38 frontend +36 unique browser cases passed**, plus10 real Supabase outcome groups. The final6 ML cases also passed again after chart refinements. Ruff across the full backend, ESLint, production build, pip check and compileall passed. Temporary fixture accounts were deleted and remote count verified0. See [full test record and screenshots](PHASE_6_TESTING.md). [Complete changed-file inventory](../research/phase6/changed_files.json) compares current eligible files to the pre-Phase6 checkpoint.
