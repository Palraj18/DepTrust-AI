# Phase 9.1 — focused ML improvement

5 December 2026. **Focused work completed: YES. Activation: NO.** Started at `9b851f9`; intermediate checkpoint `cc8fba1` preserves the experiments. All original Phase 9 checkpoint files, datasets and models remain byte-identical, including the stable synthetic naming RF and SVM research preview. No application, Docker, Grafana, Prometheus, authentication or database changes were made. No Phase 10 or deployment occurred.

## Diagnosis

Phase 9 PyPI training contained **244 presumed-benign and only 9 reported-malicious versions**, the positives spanning **six groups**. Calibration contained 52 positives in just **two groups**; validation had 11 in four groups; the consumed test had seven in four groups. npm training instead contained 1,540 positives and 260 negatives. Pooled balanced class weighting gives positives weight 0.663; a PyPI-only training cohort would give them 14.056. Global weighting therefore does not address the conditional ecosystem imbalance, and cannot create independent examples.

Feature distributions also differ. Median presumed-benign package age is approximately **1.18 days in PyPI versus 936 days in npm**; median prior releases for PyPI presumed-benign/reported classes are **2/4**, versus **40/11** for npm. This suggests source/cohort and reconstruction effects, not a universal security rule. Per-feature distributions are retained in `research/phase9_1/diagnosis.json`; no reviewed PyPI metadata feature was completely constant. Survivor selection of removed malware, presumed-benign labels and pooled calibration further limit transfer. The old test was inspected only through saved results and split diagnosis, never used for new fitting or threshold selection.

## Additional data

- **Used:** [Rahat Ahmed, PyPIguard-Research](https://github.com/rahat239/PyPIguard-Research), pinned revision `af4deace6fac97ab6397d620a3e09e926a76c15a`. Repository root **MIT** license retained; no separate processed-CSV license was found. Acquired only small precomputed numeric/text feature CSVs, never package code or third-party model binaries. Provider provenance points to ASE 2023 PyPI malware reports, registry reference sampling and Datadog npm reports. Its README discloses substantial template duplication. Source labels are reported-malicious versus **presumed benign**, not verified safety. The source authors previously used these public holdouts; they are fresh to DepTrust, not pristine to all prior feature-development decisions.
- The training CSV has **9,723 names**; four invalid distribution identities and 36 canonical duplicates were removed, leaving **9,683**. Encoded label columns and derived label-related columns never enter predictors. Connected grouping combines normalized identities, prefix families, non-generic supplied typo families and conservatively quantized static profiles, yielding **2,595 training groups**. Residual campaign/publisher dependence cannot be ruled out because publisher identities are unavailable.
- **Not used:** [Iqbal et al., zunetic/PyPiGuard](https://github.com/zunetic/PyPiGuard), described as 6,669 records/11 columns, because explicit dataset licensing was not verified. Only factual review/checksum evidence is retained.
- **Not downloaded:** [H2GLM](https://zenodo.org/records/20814365), CC BY 4.0, **155,955,356-byte malware archive** with 2,134 positive packages. It has no matched negative cohort or compatible processed-feature contract; acquiring executable payloads was unnecessary.
- OpenSSF/OSV package-report corroboration was checked separately: **18/31** retained PyPI positives returned nonwithdrawn `MAL-` reports. No report is not a negative label. This is package-level corroboration, not exact-version adjudication; benign labels remain unverified. No metric cohort or labels were changed after these checks.

Licenses, pinned URLs, SHA-256 acquisition records and eligibility decisions are under `research/phase9_1/`; raw CSVs are in ignored `datasets/phase9_1/` and the recovery archive. The entire 9.9 GB archive was not downloaded. An unauthenticated GitHub API rate limit was handled using pinned raw URLs and a metadata-only partial Git clone; no credentials or service settings were changed.

## Fixed protocol and untouched-to-DepTrust holdouts

The protocol froze configurations and eligibility rules before model scoring: two naming LR configurations (**C=0.3/1, balanced weights**) and a **64-tree, depth-6, balanced Extra Trees** static-feature model. Three-fold grouped CV, fold-local scaling/imputation and constant-feature removal used training rows only. Names use the existing 33-feature representation; static models use 30 explicit code/AST/structure counts supplied by the dataset. No label, encoded label, identity string, current registry state or future metadata is a static predictor.

The new PyPI holdout originally had 400 rows. Train-template/family overlap and all prior Phase 9 family overlap removed **199**, leaving **201**: **170 presumed benign /31 reported malicious**, including 169 negative and 26 positive groups. Both class-support gates passed. This is a separate external cohort, not a resplit of the previously consumed Phase 9 test. CV selected Extra Trees **before** scoring it. Naming-only LR C=1 had slightly higher naming CV BA than C=0.3; that tiny difference is not statistically established superiority.

No calibration or threshold was fitted after holdout access: all new scores use fixed **0.5**, remain **uncalibrated**, and are research scores. Reliable matched package-version publication and label timestamps are unavailable for the new static cohort; temporal validation is **not claimed**. Metadata-only Phase 9 LR cannot be fairly evaluated here because its 13 publication-time inputs are missing; they were not zero-filled or reconstructed from future registry data.

## Actual results

All PyPI rows below use the **identical 201-row filtered holdout**. The compatible Phase 9 baseline is its frozen **naming-only LR**, not the 49.4% result of a different metadata model on the old test.

| PyPI model | Grouped training CV BA | Fresh test BA | Precision | Recall | F1 | FPR | ROC-AUC |
|---|---:|---:|---:|---:|---:|---:|---:|
| Frozen Phase 9 naming LR | Reused artifact | 0.5161 | 1.0000 | 0.0323 | 0.0625 | 0.0000 | See raw results |
| New naming LR C=0.3 | 0.6758 | 0.7665 | 0.3692 | 0.7742 | 0.5000 | 0.2412 | 0.8389 |
| New naming LR C=1 | 0.6760 | 0.7665 | 0.3692 | 0.7742 | 0.5000 | 0.2412 | 0.8383 |
| Selected static Extra Trees | 0.8227 | **0.8651** | **0.9200** | **0.7419** | **0.8214** | **0.0118** | **0.9743** |

Selected PyPI confusion matrix: `[[168,2],[8,23]]`; Brier **0.0662**, uncalibrated. Eight positive cases were missed. The static-versus-naming comparison changes both representation and estimator, so it does not isolate a causal benefit of AST features. The same-representation naming comparison supports a limited improvement on this new source cohort, not a universal malware-detection improvement. These results must not be compared directly with old-test 49.4% PyPI or pooled Phase 9 90.8% BA.

A separate npm naming LR **C=1, balanced** was fit once on the existing **1,800 npm training rows**, with no new tuning. Its fresh source holdout had 600 raw records; 65 malformed identities and 10 canonical duplicates left 525; prior-family exclusion left **452** (254 presumed benign /198 reported). The source's `@scope@name` spellings were excluded, not silently converted into invented identities.

| npm model, same fresh 452 rows | BA | Recall | F1 | FPR | ROC-AUC |
|---|---:|---:|---:|---:|---:|
| Frozen Phase 9 naming LR | 0.5113 | 0.9596 | 0.6070 | 0.9370 | 0.6765 |
| Separate npm naming LR | 0.5392 | 0.9444 | 0.6182 | **0.8661** | 0.6706 |

Separate npm modeling does **not** provide useful detection here: its false-positive rate is unacceptable. No post-test threshold adjustment was attempted. In total: **three final PyPI fits, nine CV fits, one fixed npm fit**; no existing models were retrained and no broad hyperparameter search was run.

## SHAP, preservation and verification

Genuine **interventional TreeExplainer** explains the selected PyPI Extra Trees probability on **24 distinct held-out groups**, using 24 distinct training-background groups. All **30 retained features** contribute to the actual model output. Maximum additivity residual: **5.46e-9**; repeated contribution delta: **0**. Base, final output, signed contributions, feature names and sample global importance are saved in `shap.json` and `shap-global.png`. SHAP explains this model's source-cohort behavior, not malicious intent or verified safety.

**Research preview only:** static PyPI Extra Trees and naming LR C=1 are retained separately; fixed npm LR is retained as negative evidence. Activation is blocked by source/label limitations, residual template dependence, absent temporal and publisher contracts, and lack of a validated scan-time static-feature extractor. The existing RF remains active; SVM and all Phase 9 artifacts are preserved.

Focused tests: **30 distinct backend/ML checks passed** (29 initial, plus one new manifest check; nine Phase 9.1 checks repeated after final evidence additions). Ruff passed. Tests cover source/artifact preservation, CV and holdout group separation, template grouping, predictor exclusions, holdout gates, pre-test selection, SHAP additivity/repeatability and no relabeling/activation. Running public model-status and Phase 9 aggregate endpoints both returned **200**, with `synthetic-naming-v1` active. No frontend or service changes required browser tests or infrastructure rebuilds. No database writes or temporary accounts were created.

Reproduction: use the existing `.venv` and one-thread settings. `python -m backend.researchlab.phase9_1.experiment` refuses to overwrite completed results; `phase9_1.verify` reuses completed npm/SHAP/corroboration evidence. Do not rerun fitting or tune against these now-consumed holdouts. Fresh future confirmation requires a new cohort. The final archive includes the existing frozen/data baseline, the new four model binaries, metadata, numeric CSVs and tracked research. `phase9_1.checkpoint` verifies all Phase 9 files, scans known secrets, checks ZIP CRC and every file SHA-256, and refuses archive overwrite.

Final commit and archive integrity: `.git/deptrust-checkpoints/phase9-1-completed.integrity.json`; archive `.git/deptrust-checkpoints/phase9-1-completed.zip`. No deployment or Phase 10 work was performed.
