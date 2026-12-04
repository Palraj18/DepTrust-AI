# Phase 8 verification evidence

Version 0.8.0, 4 December 2026. Repeated attempts are not counted as additional unique passes. Fixture-backed tests and real service checks are distinguished below.

| Check | Verified result | Evidence |
|---|---|---|
| Full backend regressions |292 passed;3 explicit-live cases deselected | [JUnit](test-results/phase8-backend.xml) |
| Focused Phase 8 tests |22 passed, included in the 292 | [JUnit](test-results/phase8-new-backend.xml) |
| Explicit live npm/PyPI/OSV |3 passed | [JUnit](test-results/phase8-public-live.xml) |
| Frontend unit/integration |58 passed | [Vitest JSON](test-results/phase8-frontend.json) |
| Existing browser scenarios |51 passed, no skipped/flaky cases | [Playwright JSON](test-results/phase8-browser.json) |
| New durable-job/admin browser scenarios |9 passed, no skipped/flaky cases | [Playwright JSON](test-results/phase8-jobs-browser.json) |
| Narrow-layout recheck |1 existing mobile scenario repeated after elapsed-time text update; not an additional unique scenario | [JSON](test-results/phase8-layout-browser.json) |
| Real original Auth/history/RLS |10 outcome groups passed | [JSON](test-results/phase8-auth-history-live.json) |
| Durable jobs with real PostgreSQL |10 groups passed, including a real native worker subprocess | [JSON](test-results/phase8-live.json) |
| Direct RLS/metadata escalation/artifact revocation |3 groups passed | [JSON](test-results/phase8-security-live.json) |
| Real capacity/backoff/fencing |4 checks passed | [JSON](test-results/phase8-capacity-live.json) |
| Final native pagination/admin/cache consistency |8 checks passed | [JSON](test-results/phase8-final-live.json) |
| Separate protected native scrape targets |API and worker passed authorization, parsing, service-label and readiness checks | [JSON](test-results/phase8-monitoring-native.json) |
| Compose configuration |All 7 services pass official Compose JSON-schema validation and static security tests | [JSON](test-results/phase8-compose-static.json) |
| Advisory audits |No known Python dependency vulnerabilities; npm total 0 | [Python](test-results/phase8-python-audit.json), [npm](test-results/phase8-npm-audit.json) |
| Frozen artifacts |25 model/data files unchanged; active Random Forest remainsv 1 | [Hashes](../research/phase8/frozen-integrity.json) |

Ruff, ESLint, frontend production build, Python dependency consistency and PowerShell parsing passed. The Python advisory tool and Locust run in a separate environment; the frozen ML environment was not repinned/retrained. Real Docker image builds/runtime and Redis/Celery/Prometheus/Grafana integration remain blocked by absent prerequisites; YAML validation is not represented as a container run.

## Coverage

The existing 51 browser scenarios retain password login/restore/logout/change, private history, all original scanning modes, source/manifest/lock/multiple-file/ZIP/GitHub flows, dependency graphs, genuine individual/candidate SHAP, research analytics, exports/comparisons, keyboard/reduced-motion behavior and 320–1920 px responsiveness. Phase 8 captures use a separate filename prefix; original Phase 7 captures are preserved byte-for-byte.

Nine new scenarios cover queued intake, header-authenticated fetch-SSE, reload recovery, completed/partial private reports, genuine background SHAP and additivity, queued cancellation, retry to a new job ID, standard-user admin denial, real trusted-admin overview/search/filter/audit/confirmation, six 390/768/1440 px light/dark layouts and axe checks. New responsive tests have no axe violations. The first attempt after a port conflict is not counted as a pass; another project's processes were preserved and DepTrust moved to 8010/5180.

Backend/fault checks cover canonical idempotency/conflicts, atomic claims, lease expiry/fencing, repeated finalization, cancellation before publication, retries with retained input, invalid/expired inputs, bounded timeout, DB/Redis faults, private quotas/hashes/TTL/path/reparse boundaries, threaded input deletion, cache malformed/future/schema/size handling, conservative negative caching, immutable GitHub-tree caching, versioned public-only model predictions, JSON-only task configuration and separate metrics. Cache generations clear both API/worker local metadata before future scans even when Redis is absent; existing historical report evidence remains unchanged.

The controlled Locust workload exercises real application/model code with explicitly mocked database/public-service/Auth lookup boundaries. Its HTTP backpressure, background completion and pending/retry states are reported separately in the [load report](PHASE_8_LOAD_TEST_REPORT.md). It does not prove production PostgreSQL/Redis capacity. Native partial reports observed for bounded live package metadata remain partial; tests do not rewrite unavailable evidence into success.

## Screenshots

- [Mobile background jobs, light](test-results/phase8-jobs-390-light.png) and [dark](test-results/phase8-jobs-390-dark.png)
- [Tablet jobs](test-results/phase8-jobs-768-light.png), [desktop jobs](test-results/phase8-jobs-1440-dark.png)
- [Actual administrator overview, mobile](test-results/phase8-admin-mobile.png)
- [Source scanner](test-results/phase8-phase7-scanner.png), [graph](test-results/phase8-phase7-graph-1440-light.png), [SHAP](test-results/phase8-phase7-shap-light.png)
- [Research analytics](test-results/phase8-phase5-research-1440-light.png), [model preview](test-results/phase8-phase6-1-dashboard-390-dark.png)

Screenshots contain reserved test fixtures and point-in-time operational counts, not real users' private source. No fabricated Grafana screenshots are supplied because Grafana did not run here. Browser traces/videos and authentication-storage exports are disabled.

## Re-run

```powershell
.\.venv\Scripts\python.exe -m pytest backend/tests -m 'not live' -q
.\.venv\Scripts\python.exe -m pytest -m live backend/tests/test_live.py -q
.\.venv\Scripts\python.exe -m ruff check backend
.\.venv\Scripts\python.exe -m pip check
cd frontend
npm test
npm run lint
npm run build
```

Live two-account scripts use only administratively confirmed reserved-domain fixtures in the intended project. They never send confirmation/reset email or provision real-user roles. The fixture credentials are ignored and removed after testing. Do not run cleanup against arbitrary accounts or replace fixture identifiers with real users.

For a fresh browser run, create/verify fixtures using `python -m backend.scripts.phase4_live --output docs/test-results/phase8-auth-history-live.json`, then run the durable live script with the persistent native worker stopped (it performs its own claim/crash fault injections). Prepare `phase8_browser_fixtures`, start native services, and run `e2e/jobs.spec.js`. The standard role fixtureB must be deliberately promoted only as a reserved test account by the durable live script. Cleanup follows browser/final-live checks. These are opt-in integration actions, not ordinary startup commands.

For alternate test ports, set `DEPTRUST_BROWSER_BASE_URL=http://localhost:5180`; set `DEPTRUST_LIVE_BROWSER=1`, a distinct `DEPTRUST_BROWSER_REPORT`/output directory and `DEPTRUST_SCREENSHOT_PREFIX=phase8-` before Playwright. Retained fixture/live scripts and raw artifacts provide exact assertions. Actual email delivery, eligible-plan leaked-password protection and installed Linux container interoperability remain separate limitations.


Finalization on 5 December 2026 reused the saved passing suites instead of repeating them. [Recovery smoke](test-results/phase8-recovery-smoke.json) and [cleanup evidence](test-results/phase8-cleanup.json) verify current service identity/readiness, frozen bytes, migration alignment and removal of reserved accounts/records. Profile cascade cleanup was checked through authorized read-only SQL because direct service REST reads of profiles remain intentionally revoked; no grants were weakened. Known-value credential scans cover source/evidence and built assets, allowing only the intentionally public browser publishable key.
