# Phase 9 completion report

5 December 2026. Started from `5e396cf`; intermediate checkpoint `afb0d0e` and verified `phase9-integration.zip` preserve the completed research. **Feasible Phase 9 work completed: YES. New classifier activated for scans: NO.** The application remains version 0.8.1 with separately versioned Phase 9 research. No Phase 10 work, paid services, system changes or deployment occurred.

## Research and datasets

Reviewed **11 primary-source papers**, including USENIX package hallucination/confusion and DONAPI research, IEEE/ACM ASE inference-time defenses, recent arXiv evaluation/calibration studies, SHAP foundations and the metadata dataset paper. Authors, years, methods, reported findings and limitations are in [the literature comparison](PHASE_9_LITERATURE.md). This is a focused review, not an exhaustive systematic review or a replication of paper claims.

[Dataset inventory and rights](PHASE_9_DATASETS.md) records actual sizes, revisions, labels and acquisition decisions. The 9.9 GB Zenodo archive was **not downloaded**: HTTP ranges revealed all 103 directory entries and retrieved two tiny text members. The README confirms detailed hallucination results are withheld.

New training used **3,330 package-version metadata records**, CC BY 4.0, from Moufid et al.: **2,171 reported-malicious / 1,159 presumed-benign**, across npm and PyPI. No package code was acquired or executed. Presumed benign means no known malicious report in this source, not verified safety. Historical metadata reconstruction and labels remain source claims.

A second CC BY-NC-SA source supplied **161 observational/research entries**. Filtering retained **19 source-asserted observed npm/PyPI names** in 18 families. These have no independent negative class or raw prompt/generation logs; they were used only for descriptive registry/naming evaluation. Historical-hallucination training remains blocked rather than relabeled from maliciousness or generated spelling variants.

## Leakage controls and model comparison

The source's supplied partitions had **58 conservative naming families crossing partitions**. Unioning source groups, publishers, canonical package versions and prefix/scope families produced **1,025 groups**, with zero group overlap in fresh partitions: train **2,053**, calibration **541**, threshold validation **232**, test **504** versions. The test contains **205 groups**. Grouping is heuristic, and the largest connected group contains 371 versions.

Predictors are 33 pre-existing naming features plus 13 allowlisted publication-time metadata features. Identity strings, publisher identities, label/source fields, current/future `cur_*` metadata and unreviewed manifest attributes are excluded. Learned vocabulary, imputation and scaling fit inside training folds. Fixed anchors never use each example's parent. Metadata is not fabricated for absent synthetic names.

**Nine configurations were fitted**, with 18 training-only grouped CV fits, nine final fits and one separate exploratory temporal refit. Calibration uses a separate group cohort. Model selection uses training CV balanced accuracy; calibration/threshold decisions use their own held-out groups. Test results never select a replacement winner. No deep learning or broad search was justified.

| Configuration | Group CV BA | Raw test BA | Raw test F1 |
|---|---:|---:|---:|
| Logistic Regression | 0.9529 | 0.9416 | 0.9549 |
| Random Forest | 0.9388 | 0.9362 | 0.9368 |
| Extra Trees | 0.9472 | 0.9546 | 0.9642 |
| Linear SVM | 0.9493 | 0.9202 | 0.9412 |
| XGBoost | 0.9512 | 0.9599 | 0.9655 |
| LightGBM | 0.9499 | 0.9568 | 0.9623 |
| Naming-only LR | 0.9014 | 0.8797 | 0.9290 |
| Character n-gram LR | 0.6326 | 0.7091 | 0.7042 |
| Hybrid character + metadata LR | 0.9529 | 0.9317 | 0.9488 |

These raw comparisons use threshold 0.5. They are not the final calibrated candidate. The naming-only/text/hybrid LR rows provide representation ablations on identical splits. Metadata improves this source-cohort result; it does not establish general malware detection.

Selected **Logistic Regression**, sigmoid-calibrated with validation-selected threshold **0.36**, achieved:

| Metric | Actual 504-row group-held-out result |
|---|---:|
| Accuracy / balanced accuracy | 0.9266 / 0.9079 |
| Precision / recall / F1 | 0.9186 / 0.9723 / 0.9447 |
| ROC-AUC / average precision (PR convention) | 0.9700 / 0.9675 |
| False-positive / false-negative rate | 0.1564 / 0.0277 |
| Brier / 10-bin ECE | 0.0532 / 0.0560 |
| Score-band coverage outside threshold ±0.1 | 0.9603 |
| Confusion matrix, rows presumed-benign/reported | `[[151,28],[9,316]]` |

The 200-replicate **group-cluster** 95% BA interval is **0.8479–0.9682**; it does not include source-selection uncertainty. Calibration/threshold selection reduced test BA compared with raw LR; the raw variant was not substituted after seeing test results. Likewise, higher test scores of other algorithms did not change the CV selection.

**Critical negative result:** npm BA **0.8517** versus PyPI BA **0.4942**. The PyPI test has 7 reported-malicious rows; all 7 were missed (`[[85,1],[7,0]]`). Ecosystem/class/source imbalance and small positive PyPI support prevent promotion. The application makes this visible alongside pooled metrics.

An exploratory temporal sensitivity refit purged 1,091 straddling-group versions, fit 1,849 earlier records and scored 390 later records, obtaining BA 0.96. Its model configuration was informed by the main experiment, and cuts differ by ecosystem. **It is not a new untouched chronological confirmation**, so it cannot rescue the failed promotion evidence.

Pure prediction timing was remeasured separately from metric calculations, without retraining: three warm-process batches of 504 rows per model. LR median **10.87 ms/batch**, RF **14.20 ms/batch**, hybrid LR **55.59 ms/batch**. These include feature transformation and uncached predictions, not HTTP or registry latency. Full raw timing records are retained.

## Previous model, hybrid evidence and SHAP

The stable RF remains **synthetic-naming-v1**. On the same reused 1,299-row naming-origin benchmark, RF BA is **0.5635**, previous SVM candidate **0.6778**, and candidate unseen-transformation BA **0.4733**. Frozen RF probabilities reproduced with maximum delta **0**. These are reused results on a different target, not previous-versus-new malware performance. All eight earlier algorithm results were retained without repeating training.

For the 19 external observations, actual current registry checks found **3 registered / 16 currently missing**, with both known-present controls successful. This does not independently establish historical hallucination or attacker registration. Eighteen naming assessments abstained as uncertain. Four strategies preserve distinct outputs: registry facts; synthetic ML state; both together; both plus genuine SHAP/uncertainty. No comparative accuracy, FPR, ROC-AUC or precision is fabricated across incompatible targets or a positive-only source. Adding SHAP improves inspectability, not proven detection accuracy.

Actual explanation results:

- Stable RF: **64 SHA-priority naming benchmark rows**, 19 features; maximum additivity residual **5.25e-9**, repeated-call contribution delta **0**.
- New calibrated LR: **24 distinct held-out groups**, 46 features, 16 distinct training-background groups, two permutation cycles per row. Genuine permutation SHAP evaluates the **complete calibrated probability function**, including the clipping link. Maximum residual **3.33e-16**. This bounded approximation is not exact per-feature Shapley estimation or a population-wide importance claim.
- A TreeExplainer result for the newly trained research RF failed additivity (maximum residual **0.01297**) and was rejected. The numerical/explainer discrepancy remains unresolved for that research baseline; no explanation was adjusted to make it pass. It does not affect the preserved stable RF or the selected-model explanation.

Plots under `research/phase9/figures/` include both scoped model comparisons, confusion matrices, ROC/PR and calibration curves, genuine global SHAP summaries and signed local waterfalls. Positive/negative contributions, base/final outputs, uncertainty and intent limitations are explicit.

## Application, tests and preservation

A fixed public aggregate endpoint, `/api/v1/ml/phase9`, and a research-page panel display source rights/counts, model/version/target, comparison, per-ecosystem weaknesses, limitations and an interactive 46-feature SHAP example. The shared waterfall accepts an explicit output label while retaining the original naming label by default. No new scan-time classifier is loaded or exposed. Docker integration needed one additional COPY of the small public summary; services, credentials, WSL, metrics and authentication configuration were unchanged.

Focused verification: **33 distinct backend tests** across new research checks and existing ML regressions (32 initial, plus one artifact-reload check; 12 research tests rechecked at the end). **11 distinct frontend tests** across research, new panel and existing ML chart tests. Scoped Ruff/ESLint and production builds passed. One final **live browser flow passed**, including real login, target separation, all 46 contributions, chart interaction, comparison controls, 320/1440 layouts, accessibility, no page exceptions and actual authenticated stable-RF inference/19-feature SHAP. Screenshots are `docs/test-results/phase9-research-{320,1440}.png`.

The first live attempt exposed an omitted summary COPY in the container image; this was fixed and the affected flow passed. The initial custom-transformer artifact serialization path was corrected without repeating fitted models; the final reloaded model reproduces stored test probabilities within 1e-12. The initial pure timing included metric computation; the published timing records use inference-only measurements. These corrections and rejected results are retained, not hidden as successful runs.

All **25 frozen artifacts** remain hash-identical. Existing users, reports, private scan functionality and four scan modes are preserved; unchanged infrastructure suites were not repeated. Two reserved browser accounts were signed out/deleted and fixture credentials removed; read-only SQL verifies zero fixture users/profiles/jobs/reports/access rows. Non-fixture report/access hashes and account set are preserved. Detailed proofs and test outputs are in `docs/test-results/` and `research/phase9/`.

## Supported contribution and remaining limits

Supported contributions are a bounded ZIP64 selective-acquisition workflow, explicit source/label eligibility gates, stronger connected-group evaluation, honest source/temporal sensitivity analysis, full-function calibrated SHAP checks and an evidence-separated research interface. No novelty or real-world malware-detection improvement is established.

Outstanding: independent generation-grounded positive/negative hallucination labels; cross-source report adjudication; adequate PyPI positive support; truly new chronological confirmation; metadata reconstruction validation; semantic code/campaign duplication analysis; human explanation-quality evaluation; resolution of the research RF TreeExplainer discrepancy. No model is promoted until appropriate target-compatible evidence exists.

Final local commit and recovery integrity record are under `.git/deptrust-checkpoints/phase9-completed.integrity.json`. `phase9-completed.zip` includes tracked work, all preserved frozen artifacts, the new metadata CSVs and separately versioned research models. CRC, every file hash, known-credential exclusions and workspace agreement are verified. Earlier checkpoints/archives are preserved.
