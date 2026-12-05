# Phase 12 — final functional verification

Date: **6 December 2026 (Asia/Kolkata)**. Starting checkpoint: `7f5fc9742f20d4de8ec76be87267267387de9899`. Scope: final MCA demonstration readiness for 12 December, essential defect fixes, and recovery documentation. Version remains 0.8.1. No redesign, new infrastructure, deployment, retraining, dataset changes, or new research experiments.

## Outcome

The supported application flows are demonstrable on the configured seven-service Docker stack. Every requested scan mode returned a genuine persisted report. Two reproducible defects were fixed: project CSV export with a null SHAP field, and inaccurate/missing active-feature tooltip definitions. External checks can still produce partial evidence; this is an expected limitation and is shown explicitly. Email delivery is not certified.

Final Git checkpoint: local tag **`phase12-completed`**. Resolve the exact commit using `git rev-parse phase12-completed`; the same hash is recorded inside the final recovery archive and its adjacent integrity record. The tag identifies this report's final source tree without a circular self-referential commit hash.

## Verification evidence

| Check | Actual result / evidence |
| --- | --- |
| Initial repository | Clean at the requested checkpoint; no AGENTS.md found in the repository; previous phase evidence reviewed |
| Docker | Frontend, backend, worker, redis-cache, redis-broker, Prometheus, Grafana healthy; readiness reports database/model/worker/cache/broker available |
| Frontend unit/component suite | **16 files, 90 tests passed**, `npx vitest run --maxWorkers=2` |
| Focused backend regression | **267 passed** covering parsing, project security/integration, ML, authentication, reports, jobs and metrics; [JUnit](test-results/phase12-backend.xml) |
| CSV-fix regression | **44 passed** across security/report and project integration tests, including new null-SHAP regression; [JUnit](test-results/phase12-export-regression.xml) |
| Changed SHAP component | **2 files, 7 tests passed** after glossary correction |
| Static checks | ESLint and Ruff pass; production Vite build succeeds. Bundler emits existing third-party module-directive notices; these are not build failures |
| Real browser | **3 focused Playwright tests passed**, actual Docker frontend + disposable Supabase accounts; [navigation/demos](test-results/phase12-browser.json) and [visible scan/SHAP submission](test-results/phase12-browser-submit.json) |
| Served frontend | Nginx index and 15 entry/vendor/scanner/results/graph/SHAP assets match the current production build byte-for-byte; [proof](test-results/phase12-served-build.json). Comparison uses a Vite build without private env files to match Docker's build context |
| Registry + OSV + scan modes | [Live results](test-results/phase12-live.json), actual running API and public upstreams; stored evidence reused during export-fix verification |
| Real jobs | Actual Redis/Celery scan + explanation jobs, authenticated SSE, stored results; project progress/cancellation/ownership [proof](test-results/phase12-job-controls.json) |
| Monitoring | Prometheus API/worker targets both up; five Grafana dashboards accessible using existing local credentials; [proof](test-results/phase12-monitoring.json) |
| Data preservation | Four disposable accounts across two bounded test batches removed and remotely verified 404; all **19 existing non-fixture reports** and trusted access rows retain their original hashes; [proof](test-results/phase12-preservation.json) |
| Frozen artifacts | **36/36 model files** hash-match Phase 9.1; the final archive additionally compares every archived model/dataset file against the complete Phase 9.1 frozen inventory |

The backend suite uses external-service test doubles for deterministic regression coverage. The separate live scan/job/browser evidence uses real services. Previous wide viewport, WebGL landing, accessibility, loading/error, mocked reconnect and tooltip-dismissal checks are reused from [11.4.3](PHASE_11_4_3_REPORT.md), [11.4.2](PHASE_11_4_2_REPORT.md), and the Phase 8.1 reports. This phase does not claim a fresh exhaustive browser test of every viewport, every network-failure combination, or all prior research experiments.

Bounded frontend test, lint, build and browser output is retained in [phase12-checks.txt](test-results/phase12-checks.txt). Backend counts are retained in the linked JUnit files.

## Scanning and dependency analysis

Live HTTP 200 + saved persistence was obtained for manual input under **all three strategies**, package.json, requirements.txt, manifest upload, Python source, JavaScript source, TypeScript source, pyproject.toml, Pipfile, package-lock.json, pnpm-lock.yaml, Pipfile.lock, six-file input, the generated ZIP, and the public `pypa/sampleproject` repository. The fixtures were exported directly from `demoFixtures.js`; they were not replaced by a separate synthetic backend fixture.

Browser checks load every applicable demo action, inspect the populated inputs, and confirm no scan POST occurs until submission. Existing component tests also cover accidental-overwrite guards. Source and lockfile language/format selectors populate the matching path and content. ZIP extraction and sandbox parsing evidence from 11.4.3 is reused alongside the new genuine ZIP scan.

The wider supported lockfile readers are covered by the passing parser regressions: npm v1/v2/v3, Yarn classic/modern, pnpm v6/v9, Pipfile.lock, Poetry and uv. Additional `npm-shrinkwrap.json` v1/v2/v3 alias checks extracted the pinned lodash identity correctly. [Lockfile evidence](test-results/phase12-lockfile-parsers.json) distinguishes this static-parser coverage from the three built-in fixtures scanned live; not every lockfile format was sent to public services again.

Representative observed outcomes:

- `lodash@4.17.20`: public npm version exists; **4 matched advisories** in the recorded hybrid scan.
- `requests==2.19.1`: public PyPI version exists; **5 matched advisories**.
- `@types/is-number@3.0.0`: exact scoped npm version exists; no matched advisories in the recorded check.
- `react@^18.0.0`, `numpy>=1.26`, unversioned requests: unresolved exact versions; no installed version guessed.
- `react@999999.0.0`: registry package exists, exact requested version absent.
- `ai-fast-utils` and a fresh reserved-style random package name: public registry absence in these checks; absence is not proof of hallucination.
- Some source/GitHub checks returned `unknown` registry evidence and partial coverage; the application retained uncertainty rather than converting it to absence or a safe verdict.

Registry-only results correctly omit OSV checks; registry+OSV omits ML; hybrid adds experimental naming assessments. Backend regressions cover classification precedence, failed registries/advisories, recommendations, exact-version handling, malformed inputs, and evidence ownership. Registry presence and no matched advisory are never treated as a guarantee of safety. Advisory counts are time-specific observations.

## ML, SHAP, graph and insights

The active model is `synthetic-naming-v1`, **Random Forest**, with threshold **0.5** and abstention half-width **0.1**, using `abs(probability - threshold) <= band` plus out-of-training-range abstention. Boundary display derives from the returned configuration. Floating-point representation applies at exact decimal endpoints.

The real explanation job for lodash returned 19 signed contributions in **synthetic-positive probability** space:

```text
baseline                  0.49591562925168936
sum of contributions     -0.07856924652037378
model output              0.4173463824797815
absolute residual         2.5153407134936856e-10
```

This is a genuine active-model prediction and SHAP calculation, not a mocked waterfall. The stored scan was not rewritten by the explanation. Research model previews and recorded Phase 9/9.1 summaries remain separate from scan-time inference; public research endpoints returned 200. No evaluation metrics were regenerated. The known synthetic naming experiment's roughly 58.2% held-out balanced accuracy is not malware or hallucination detection accuracy.

The six-file graph has **18 nodes, 17 edges, maximum depth 2**. Roots, direct edges, and the scoped-package transitive edge originate from parsed declarations/lockfile evidence. Browser checks exercised node hover/selection, zoom, graph search, transitive filtering, inventory table, and the recommendations tab. Prior pan/fullscreen/tooltip evidence is reused; a fresh exhaustive pan/touch gesture matrix was not run. JSON, CSV, and schema-validated CycloneDX 1.6 exports succeeded for manual and multi-file reports. Saved JSON findings match the original stored scan. Unsupported references are not followed or executed.

## Background processing, authentication and persistence

The live manual job was observed as **queued → running/validating → completed** through real authenticated SSE. The SHAP artifact job completed and its private result was retrieved. A second genuine project job was observed **queued → running → completed_partial**, with actual final counters **12/14**. These are stage counters, not a fabricated overall percent; SSE's three-second snapshots may skip fast intermediate stages. Completed-partial is not described as complete coverage.

Cancellation returned and persisted `cancelled`; retrying that cancelled job returned **409**, as required by the retry policy. Successful retry of an intentionally failed real job was not forced in this phase; retry state-machine, retention and fencing regressions passed, and previous infrastructure fault/retry evidence is reused. Real job history, Track progress, Full Studio navigation and completed report retrieval were checked. Mocked SSE was not the sole evidence.

Disposable confirmed accounts logged in against actual Supabase. Browser session restoration, protected-route redirects and logout passed. An additional browser test submitted a genuine background scan using the visible Scan Packages button, opened its completed report, queued SHAP using the visible control, and navigated to the genuine 19-contribution Studio result. Both accounts were denied access to each other's report/export/graph resources. Cross-account job reads were denied. Dashboard `totalScans` matched its account's actual stored history (**18 at the recorded comparison**); filtered vulnerable lodash history returned **9 matches**. History order is the existing newest-first database order, not a newly added user-selectable sort. Existing ownership/regression checks cover private history and report operations.

Registration confirmation and password recovery retain their existing forms/callback behavior and prior regression evidence. No email was sent to a real recipient. Admin creation of confirmed disposable test accounts does not prove signup mail delivery. End-to-end SMTP delivery, clicking verification/recovery emails and external provider availability remain unverified.

## Defects fixed and preservation

1. **Project CSV HTTP 500:** a valid project ML assessment can contain `shap: null`. CSV export previously called `.get()` on that null value. It now exports an empty SHAP-contributions array while preserving the assessment and all findings. Reproduced against a genuine stored multi-file report, regression-tested, then retested against rebuilt Docker services.
2. **Incorrect SHAP feature descriptions:** nearest-anchor distance was incorrectly called Damerau-Levenshtein; vowel ratio used an incorrect denominator; normalized leaf name length and hyphen semantics needed clarification; two glossary keys did not match active features. Corrected the definitions and documented all 19 active lexical/context features. No model code or SHAP arithmetic changed.

Only backend/worker images affected by the export correction and frontend affected by the glossary correction were rebuilt. Redis and monitoring were preserved. No database schema, datasets, frozen models, research metrics, landing page, or authentication logic changed. Existing Git checkpoints remain in place. No deployment was performed.

## Recovery and presentation readiness

Use [DEMO_GUIDE.md](DEMO_GUIDE.md) for exact PowerShell start/stop/restart commands, all scan examples, the timed workflow, and troubleshooting. The configured laptop stack was left running and healthy.

Final source/frozen-artifact recovery archive: `.git/deptrust-checkpoints/phase12-completed.zip`. Its `CHECKPOINT-MANIFEST.json` and adjacent `.integrity.json` record the exact Git commit, archive hash, CRC and per-file hash verification, Python source parsing, frozen baseline comparisons and known-credential scan. Private env files and hosted user data are deliberately excluded; keep the existing private configuration and Supabase project. The archive is a source/artifact recovery checkpoint, not a new database backup or proof of a fresh-machine installation.

The prior Phase 11.4.3 archive contains source without the ignored model/dataset inventory. The final Phase 12 archive combines the final tracked source with all frozen model/dataset members of the complete Phase 9.1 recovery baseline; it verifies their current hashes before including them. Earlier archives are preserved unchanged.

**Assessment:** ready for the documented local MCA demonstration with a confirmed account and available external services, with a saved-evidence fallback prepared in the presenter's own account. Do not promise universal registry availability, complete resolution of arbitrary lockfiles/imports, email delivery, production readiness, or validated malware/hallucination detection. Do not start Phase 13 automatically.
