# Phase 8.1 completion report

**Phase 8.1 fully completed: YES (local implementation and verification).**
Application **0.8.1**, verified 2026-12-05, Asia/Kolkata.

## Delivered and verified

The existing Phase 8 framework now runs on actual Docker infrastructure:
React/Nginx, FastAPI, two private Redis services, one solo Celery worker,
Prometheus and Grafana. All seven long-running services are healthy. A separate
network-disabled, one-shot initializer safely sets monitoring-volume ownership.
The existing hosted Supabase database/Auth project is reused; all five migrations
matched local history, and none were reapplied. No second PostgreSQL instance,
deployment, model training or service purchase was performed.

Actual background processing passed for manual packages, manifests, source files,
manifest uploads, ZIP uploads and a public GitHub commit-pinned snapshot. Tests
verified progress snapshots, authenticated SSE, browser refresh, forced stream
failure with continuing polling, automatic authenticated reconnection, owner
cancellation/retry, persisted reports, private history, graphs, SBOM and genuine
SHAP. Old lease tokens and duplicate task deliveries cannot publish extra reports.

Actual Redis checks cover authenticated connectivity, cross-client hit/miss,
expiration, distributed singleflight, atomic limits, AOF and no-eviction broker
configuration. PostgreSQL remained authoritative during broker/cache outages and
worker crashes. Six recovery groups passed using actual kill/stop/restart, real
lease expiry and transaction fences. Every recovered job saved one report;
cancelled jobs saved none. All 26 load-test reports survived container recreation.

The active model remains Random Forest `synthetic-naming-v1`. Linear SVM
`synthetic-naming-v2` is a research preview. Its actual Docker SHAP check had an
additivity residual of approximately 1.1e-16. All **25 frozen model/dataset files**
and all **154 pre-existing screenshots** match the Phase 8 checkpoint. No research
results were changed or new training results invented.

## Infrastructure corrections

Builds are sequential, numerical threads bounded, and the worker uses solo
concurrency 1. Services have CPU/RAM/PID limits, dropped capabilities, protected
secrets and bounded logs. Redis and worker metrics have no host-published port.

Repeated memory pressure was addressed by pausing heavy checks and, with explicit
user approval, setting only `[wsl2] memory=4GB`. Docker's effective memory limit
was verified as 4,108,668,928 bytes. CPU, swap and other WSL settings were preserved.
No unrelated application was stopped. The native startup script now tolerates a
stopped Docker daemon and preserves unrelated processes when stale PIDs are reused.
The final restart check also fixed PowerShell 5.1 treating redirected Docker
progress as an error. The wrapper now judges actual exit codes; redirected restart,
readiness recovery, status and rejection of an intentional nonzero command passed.

Prometheus needed an explicit storage path and initialized volume ownership.
A separate monitoring UI bridge fixed host connectivity while retaining an isolated
scrape network. Windows blocked port 3000, so Grafana uses port 13000. Monitoring
uses private passwords; anonymous access, telemetry and automatic plugin
preinstallation are disabled. Two protected scrape targets and five provisioned
dashboards were verified. Screenshots wait for rendered charts, rather than titles.

The browser audit also found a 320px overflow in dependency-graph pagination on
populated project reports. Buttons now wrap. Both affected mobile themes passed
rechecks; all other tested widths/themes passed. Existing screenshots were kept.

## Actual results

| Verification | Result |
| --- | --- |
| Backend regression | 292 passed |
| Public registry integration | 3 passed |
| Frontend unit tests | 58 passed, 9 files |
| Native browser | 48 unique cases passed after the two mobile corrections |
| Docker browser | 15 passed, including accessibility, jobs/admin/SSE and monitoring |
| Monitoring rendering | 2 strengthened cases passed on recheck; five rendered dashboard screenshots |
| Actual Redis | 6 checks passed |
| Actual recovery | 6 groups passed |
| Real Supabase authorization | 10 groups passed |
| Direct RLS/metadata forgery/deletion security | 3 groups passed |
| Ruff / ESLint / production image build | Passed |
| Native/container dependency checks | Passed |
| Python container / npm audits | 89 Python packages audited; zero known vulnerabilities in either audit |

There are **63 unique passing browser cases**, not 67 distinct cases: the execution
history includes two corrective mobile reruns and two strengthened monitoring
reruns. Original failed attempts and the successful rechecks are retained as evidence.

| Concurrent clients | Accepted/completed | Expected 429 | Median/P95 submission seconds |
| --- | --- | --- | --- |
| 1 | 1/1 | 0 | 2.063 / 2.063 |
| 5 | 5/5 | 0 | 1.672 / 2.000 |
| 10 | 10/10 | 0 | 1.922 / 2.281 |
| 25 | 10/10 | 15 | 3.312 / 3.813 |

All **41 submissions** reconcile: 26 completed jobs and 15 expected throttles.
There were no failed, cancelled, expired, pending or retry-pending load jobs.
Maximum sampled aggregate container RAM was 948.1 MiB; minimum measured host
available RAM across load runs was 1,802.4 MiB. The performance report records
throughput, queue/completion time, cache ratios, CPU and full sampling boundaries.

## Evidence and cleanup

Raw results are under `research/phase8_1/` and `docs/test-results/phase8-1-*`.
Real live registry/GitHub checks are separate from controlled load/recovery runs,
which substitute only public upstream responses. Auth, PostgreSQL, Redis and
Celery remain real in those controlled runs. Fixture cache database 1 is isolated
from normal cache database 0 and has been cleared; normal entrypoints are restored.

Both reserved accounts, their jobs/reports/profiles/access rows, private temporary
inputs, fixture credentials and their two audit rows were removed and checked.
Unrelated audit records were preserved. Read-only SQL verified zero fixture rows.
Non-fixture report and access-row SHA256 fingerprints still match the baseline;
the original real account remains present and its privileges are unchanged.
Operational worker/aggregate monitoring history follows its normal retention.

Credential scanning passed for source/build output. The final archive additionally
checks known credentials, frozen files, CRC and every file's SHA256. Its manifest
records the exact final Git commit; the sibling integrity JSON records the ZIP hash.

## Screenshots

- [Prometheus targets](test-results/phase8-1-prometheus-targets.png)
- Grafana: [application](test-results/phase8-1-grafana-1.png),
  [workers](test-results/phase8-1-grafana-2.png),
  [cache](test-results/phase8-1-grafana-3.png),
  [ML/SHAP](test-results/phase8-1-grafana-4.png),
  [infrastructure](test-results/phase8-1-grafana-5.png)
- [Queued scans on mobile](test-results/phase8-1-docker-phase8-jobs-390-light.png)
- [Polling/reconnection](test-results/phase8-1-docker-phase8-polling-reconnect.png)
- [Corrected 320px layout](test-results/phase8-1-native-phase4-1-menu-after-320-light.png)

## Operating the project

```powershell
./scripts/deptrust.ps1 docker-start -NoBuild -Monitoring
./scripts/deptrust.ps1 docker-status
./scripts/deptrust.ps1 docker-stop
```

Stop Docker services before `./scripts/deptrust.ps1 start` for native mode.
Normal stop retains persistent volumes. Detailed commands, credentials handling,
admin provisioning and email setup are in PHASE_8_1_HANDOFF.md.

- Frontend: http://localhost:5173
- FastAPI docs: http://127.0.0.1:8000/docs
- Prometheus: http://127.0.0.1:9090 (protected)
- Grafana: http://127.0.0.1:13000 (protected)

## Limits and manual actions

These are short local bursts through two reserved accounts with one worker, not
25 distinct users or a production capacity test. Public registry responses were
controlled during substantial load. Docker/WSL overhead is excluded from container
RSS totals and included in host available-memory measurements. A dashboard can
truthfully show `No data` when no matching error series exists.

One additional ad hoc SHAP request returned 401. Independent immediate/delayed
private-access and SHAP rechecks passed with aligned host/container clocks. Its
cause was not established; authorization logic was not relaxed. Planned suites
passed and no reproducible authentication regression remains.

The actual local confirmation/reset callback allowlist and email-confirmation
setting were inspected and match port 5173. Real mailbox delivery/custom SMTP was
not verified. The handoff lists the SMTP fields and mailbox checks needed if email
onboarding/recovery delivery is required. No real account was promoted: the handoff
provides a preview plus explicit-confirmation command for voluntary admin setup.

Dependency audits and local security checks do not establish production hardening
or an image-OS penetration-test guarantee. RF/SVM remain experimental synthetic
naming models. Future capacity work should use more distinct accounts, longer
runs and representative hardware while retaining the existing evidence boundaries.

## Recovery

Local progress checkpoints: `ed340d6`, `b02ef4c`. The final completion commit is
recorded in the completed archive manifest and reported in the final handoff.

Final archive: `.git/deptrust-checkpoints/phase8-1-completed.zip`.
Integrity record: `.git/deptrust-checkpoints/phase8-1-completed.integrity.json`.
Earlier Phase 8 and Phase 8.1 progress archives remain intact. Credentials,
environment files, installations and unnecessary generated files are excluded.
