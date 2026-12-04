# Phase 6.1 ML technical report

Version 0.6.1 ?4 December 2026. Local development only; no deployment, college paper/PPT, purchase or paid AI API.

## Delivered outcome

An expanded6,597-row synthetic experiment compares8 algorithms, grouped hyperparameter search, sparse character TF-IDF,33 numeric/similarity features, OOF-trained ensembles, feature ablations, learning curves, separate-family calibration, cluster confidence intervals and genuine complete-function SHAP. The calibrated Linear SVM improves balanced accuracy on a new family holdout to67.8% versus56.4% for the frozen Phase 6 model on identical rows. Its47.3% result on unseen transformation types fails the predeclared promotion gate. **Phase 6 remains active**; the improved in-distribution candidate is exposed only as an authenticated research preview. No alternate model is chosen after seeing final results.

[Dataset/provenance audit](PHASE_6_1_DATASET_AUDIT.md) ? [all comparisons and exact metrics](PHASE_6_1_MODEL_COMPARISON.md) ? [verification/screenshots](PHASE_6_1_TESTING.md) ? [commands/rollback/recovery](PHASE_6_1_HANDOFF.md).

## Features and training

The shared versioned extractor adds normalized edit distance, prefix/suffix/character overlap, vowel/digit transitions, maximum character frequency, consonant runs, numeric/short tokens, leading/trailing digits, separator runs and token-length variation to the existing19 numeric features. Character TF-IDF2?4grams (max4,000, min_df2, sublinear TF) joins scaled numeric features through FeatureUnion for linear models. Sparse representations preserve memory and retain readable character features. Feature ablations measure numeric-only, character-only, hybrid and similarity-excluded alternatives. Registry/label/source/parent proxies and fabricated metadata are excluded.

CPU training took97.03 seconds in the recorded run, with 3-fold group-aware validation and16 configuration trials. Grouped folds are source-controlled. SVM probabilities use an explicit uncalibrated link; a separate calibration set fits the final sigmoid, with a different validation set selecting calibration and threshold. The selected final full fit converged; disclosed dual-solver warnings in some smaller CV fits are accompanied by a converged primal confirmation on training folds. No test score or calibration figure was invented.

## True calibrated SHAP

The selected score is sigmoid(a * linear_margin+b), including the independently fitted calibrator. Its complete final logit is linear in the fitted numeric/TF-IDF representation. Actual interventional LinearExplainer uses scaled coefficients/intercept and32 training-only background rows;64 frozen held-out explanations generate global importance, beeswarm and waterfall. Base plus all signed contributions equals the final logit; applying sigmoid matches the actual final naming probability, max checked probability-link error6.66e-16. A fresh full-fit clone reproduces the underlying selected model exactly (delta0).

Character-pattern names are translated into readable labels; feature-group totals distinguish naming structure and character patterns. Contributions are associations, not causes. Unlike the old forest's probability-unit explanation, these values are in log-odds. The UI displays the correct scale, final sigmoid probability and signed factors; it never labels log-odds as percentage points. All nonzero contributions are retained so top-factor views can aggregate the remainder without breaking the sum. Correlated features, the small background and only64 global examples limit interpretation. Candidate output may abstain for threshold-band or marginal-range reasons; the range check cannot detect every shift.

## Backend, frontend and private storage

The original evidence-aware scan path is preserved. npm/PyPI existence, exact versions, OSV advisories, reported-malicious evidence and existing heuristic rules remain independent. A low naming score never overrides a vulnerability or malicious report. Unknown upstream states remain uncertain; absence is not proven AI origin. No new automatic package substitution or unverified upgrade recommendation is introduced.

The active-model lifecycle uses fixed trusted versions with source hash allowlists,8MiB artifact limits, verified immutable bytes before joblib loading, exact dependency/version and ordered-feature/vocabulary checks, startup SHAP checks, local-only activation/rollback and an intact Phase 6 fallback. Candidate preview shares the same authenticated30/account/minute limit and two admitted jobs as existing inference; caches remain bounded. Models are never retrained during requests. Unavailable/untrusted candidates fail explicitly. A requested active v2 with unavailable artifacts falls back to trusted v1 with a sanitized fallback reason.

Public `/api/v1/ml/study` serves aggregate experiments without user data. Authenticated `/api/v1/ml/candidate/explain` previews only the fixed trusted research candidate; arbitrary paths/models are not accepted. `/status`, `/info`, `/predict` and `/explain` continue using the active Phase 6 model. Old reports preserve their original model/version and are not rescored by opening history.

Research & Analytics gains six linked in-page sections: Overview, Model Performance, Dataset Analysis, Explainable AI, Experiments and Limitations. It shows comparable cohort results, confusion/error metrics, measured ROC/PR/calibration curves, family counts, feature ablations, ensemble/learning results, promotion failures and actual per-package candidate SHAP. Heavy charts remain lazy-loaded; long curves are visually subsampled and full arrays remain in artifacts. No sidebar page was added. Phase5/6 historical analytics remain clearly identified beneath the new study.

All four scan modes accept an optional bounded80-character project/scan name. It is saved inside the original immutable JSON report and displayed in private history/results and authorized exports. Internal IDs remain unchanged. The history query selects only a JSON field alias through the existing owner-restricted table; no migration or RLS weakening was necessary. Existing reports without names remain compatible. CSV formula escaping applies to names too. A latent account-menu accessible-name mismatch uncovered at tablet width was fixed.

## Performance, security and preservation

Recorded local median/p95 candidate prediction5.14/6.79ms, complete SHAP service32.28/39.52ms, cached prediction0.015/0.033ms and cached explanation2.18/2.84ms (larger explanation JSON copying included). The same-run Phase 6 service medians are12.84ms prediction /15.68ms explanation. These wall-clock values are workload/machine-specific, not remote SLAs. Raw20-name repetitions and cold/warm startup measurements are separate artifacts. Explainability is more expensive despite faster candidate prediction; there is no silent timing comparison between batch SHAP and full HTTP/report latency.

Frozen Phase 6 artifacts/data/reports and a pre-change checkpoint are preserved. The repository still has no committed baseline; no existing changes were reset or committed. Scanned dependencies were never installed/executed and private code never sent to an external AI service. Modern backend secret keys remain server-only. The full test and cleanup results are in the verification record.

## Remaining limits and next work

The candidate is not promoted because it fails generalization beyond the observed generator. Calibration is synthetic-cohort-specific, historical labels remain unsuitable, external spelling pairs mix provenance, grouping is heuristic, and one holdout cannot establish real-world security effectiveness. Some original CV/learning fits have disclosed approximate-solver limits. Independent adjudicated real spelling-confusion labels, matched negatives, pre-registered prospective cohorts, transformation stress tests and calibration stability are required before reconsidering promotion. Do not lower the failed gate or select a new model using this final test. Production deployment, SMTP delivery and distributed rate limits remain separate work.


Post-hoc sensitivity: [group permutation measurements](../research/phase6_1/permutation_groups.json) permute numeric and character blocks on256 frozen test rows with5 repetitions; these are descriptive sensitivity checks, never feature/model selection. The [cold-start timings](../research/phase6_1/cold_start_latency.json) use two fresh Python processes per model, without flushing OS caches.

Official sources reviewed: [PyPI Index API](https://docs.pypi.org/api/index-api/), [PyPI terms](https://policies.python.org/pypi.org/Terms-of-Service/), [npm terms](https://docs.npmjs.com/policies/open-source-terms/), [external pair repository](https://github.com/ecosyste-ms/typosquatting-dataset), [OpenSSF license](https://github.com/ossf/malicious-packages/blob/main/LICENSE), [USENIX artifacts](https://github.com/Spracks/PackageHallucination), [LightGBM](https://lightgbm.readthedocs.io/en/stable/Python-Intro.html), [CatBoost](https://catboost.ai/docs/en/concepts/python-installation), [Supabase JSON](https://supabase.com/docs/guides/database/json) and [changelog](https://supabase.com/changelog.md).


Final verification:181 backend tests,3 explicit registry/OSV checks,41 frontend tests and43 unique browser scenarios verified;10 real Supabase outcome groups passed. The full browser run passed42 cases, and its corrected duplicate-title selector passed in a targeted retest; both raw reports are retained. A final42-case ML/API rerun covers the bounded-worker cold-load change. No unresolved executed-test failures remain. Temporary reserved fixture users were deleted and remote count0 verified. [Exact testing/screenshot record](PHASE_6_1_TESTING.md) ? [changed-file inventory](../research/phase6_1/changed_files.json).
