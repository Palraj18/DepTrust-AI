# Phase 8.1 job progress, SHAP and monitoring fix

Verified locally on 5 December 2026. Application version remains 0.8.1.

## Changes

- Track progress previously changed the URL and highlighted a list row. It now opens, scrolls to and focuses an accessible job-details panel, including when the job is outside the latest list or hidden by filters. Closing and reopening work for terminal jobs too.
- The panel shows the current execution stage, actual processed/total counts when supplied, submitted/started/updated/finished timestamps, attempts, retries, progress revision and diagnostics. Authenticated live events update active work, with individual-job polling as fallback. Terminal states stop streaming; access failures have explicit reload controls.
- Cancel, retry, refresh and JSON download have disabled/pending feedback and visible errors. Capability and detail loading failures no longer silently hide the feature.
- Completed explanation jobs have a View SHAP Explanation button. The website renders the private job artifact using the existing interactive waterfall: top/all factors, clickable feature values, baseline, model output, final naming probability, uncertainty/abstention wording, additivity residual and limitations. JSON remains downloadable. Deep links reopen the explanation; its query is scoped to the user and discarded on unmount.
- No model, training data, database migration, authentication policy or report content was changed.

## Monitoring diagnosis and result

The previous short-window histogram-rate query required observations and multiple scrapes; idle intervals could show No data or misleading zero durations with its denominator clamp. It also combined computation and cache reuse, while Redis inference hits bypassed timing instrumentation.

New counters and call-duration histograms distinguish `computed`, `memory_cache`, `redis_cache`, `unavailable` and `error`, with only bounded service/operation/outcome labels. Existing duration metrics remain compatible. The dashboard explicitly shows observed means and counts since process start; no observations remain empty, and restarts reset counters. These are call wall times including dispatch/cache access, not isolated algorithm benchmarks. Synchronous batch enrichment is outside these new call metrics.

Both actual Prometheus targets were healthy. All three updated Grafana ML panels rendered with no No data or panel errors. Fresh and cached direct API inference/SHAP calls and actual Celery SHAP jobs were verified separately. Recorded observed mean call durations:

| Service / operation | Fresh | Memory cache |
|---|---:|---:|
| API inference | 9.62 ms | 0.38 ms |
| API SHAP | 9.01 ms | 0.50 ms |
| Worker SHAP | 18.92 ms | 0.81 ms |

These are small local observations, not load-test or general performance claims. Redis hit instrumentation passed its focused regression test; no additional live Redis load test was repeated.

## Verification

- Backend: **47 passed** across job/ML regressions and new outcome instrumentation tests. Reused unchanged passing results after resumption.
- Frontend: **20 passed** across job details, existing jobs and ML tests; **8 job-detail tests passed again** after the final focus/loading adjustments. Ruff, scoped ESLint, production frontend build and cached backend/worker builds passed.
- Live completed-job browser flow: **1 passed**. A real scan and two real Celery explanation jobs produced fresh/cached results with **19 contributions** each and additivity residual **4.35e-10**. Verified chart interaction, JSON contents, deep links, cross-account 404 denial, accessibility and responsive layouts at **320, 768 and 1440 px**; no page exceptions.
- Monitoring browser flow: **1 passed**. Actual authenticated Prometheus queries, Grafana provisioning and all three rendered panels checked. Reused this passing result on resumption.
- Controlled durable-state browser assertions covered queued/running/failed/cancelled detail panels, focus/reopening, filtering and cancellation at 320 px before the interruption. That original full scenario was interrupted and is not counted as a passed browser test. Its retry created a replacement that reached completed_partial during the earlier live inspection. All requested states are covered by the passing frontend regressions.
- The first completed-job browser attempt read dimensions during a responsive layout transition and failed. The assertion now waits for layout to settle; the final complete SHAP flow passed. This initial failure is retained in `test-results/job-ux-completion-browser.json`, alongside the passed monitoring result.
- All seven Docker services remain healthy. No full historical suites or new load tests were run.

Evidence: `docs/test-results/job-ux-*.txt`, `job-ux-shap-browser.json`, `job-ux-completion-browser.json`; `research/phase8_1_job_ux/` contains fresh/cache observations, Prometheus results, preservation fingerprints and frozen-artifact verification. Screenshots: `job-ux-shap-{320,768,1440}.png`, `job-ux-grafana-ml.png`, and the four controlled-state images.

## Preservation, cleanup and limitations

The existing user's **10 saved reports**, account set and access records match the preservation baseline. All **25 frozen model/dataset files** match the prior hashes; active model remains **synthetic-naming-v1**. Two reserved test accounts were globally signed out and removed. Read-only SQL verified zero remaining fixture users, profiles, jobs, reports and access records; temporary input files and the local fixture credentials were removed. Non-fixture audit records were preserved. See `test-results/phase8-1-job-ux-cleanup.json`.

SHAP remains an experimental naming-model explanation, not a maliciousness verdict or statistical confidence interval. Progress shows the stage and counts actually supplied by the worker, without invented percentages or a historical stage timeline. No deployment, retraining, new dataset, Phase 9 work or infrastructure password changes occurred.

The final clean local Git checkpoint and `phase8-1-job-ux-completed.zip` are recorded by the recovery helper under `.git/deptrust-checkpoints/`; archive CRC, every file SHA-256, frozen artifacts and known-credential exclusion are verified. The original Phase 8.1 archive is preserved.
