# Phase 8.1 infrastructure testing

Verification date: 2026-12-05 (Asia/Kolkata). Source baseline: `66cf5bb`.
Final verified totals are recorded in PHASE_8_1_REPORT.md.

## Evidence boundaries

`research/phase8_1/live.json` and `extended.json` exercise actual containerized
API, Redis, Celery, hosted Supabase Auth/PostgreSQL, and public registry/GitHub
APIs. Manual, manifest, source, manifest upload, ZIP upload and GitHub jobs were
processed. Saved reports were retrieved through their owner-authenticated report
endpoint; `/jobs/{id}/result` is for private generated artifacts and can be null
for a scan job. The extended test verifies those reports explicitly. Genuine
queued SHAP additivity and original-report immutability were checked.

`redis.json` covers actual authenticated broker/cache connections, cross-client
cache miss/hit, TTL/expiration, atomic distributed rate limiting and durable AOF
broker settings. Redis is not published to the host. It remains an accelerator
and delivery mechanism; PostgreSQL records authoritative job state and history.

`faults.json` uses the explicit `infra/compose.integration.yml` override. Only
public registry/OSV transport is substituted. Authentication, account access,
PostgreSQL RPCs/transactions, Redis, broker delivery and Celery are real. The test
uses actual lease deadlines, SIGKILL, SIGTERM, container stop/start and duplicate
Celery delivery. No lease timestamps are artificially advanced.

The fixture cache uses Redis database 1, separate from the normal public cache
in database 0. The test API authenticates normally and then additionally restricts
private access to reserved `phase4-*@example.test` accounts. No runtime setting
activates this test factory. Normal Compose entrypoints are restored after tests.

## Recovery assertions

- Broker downtime: submissions survive in PostgreSQL; the outbox republishes them.
- Queued cancellation survives broker restart and creates no report.
- Optional cache downtime retains bounded scanning and PostgreSQL persistence.
- A killed worker's actual lease expires, reconciliation permits another attempt,
  and the recovered job persists exactly one report.
- Old lease tokens cannot finalize recovered or cancelled work.
- SIGTERM permits a bounded active task to finish once before worker shutdown.
- Duplicate and unknown task UUID delivery creates no duplicate report/attempt.

An initial fixture used a cacheable slow package name and completed too quickly
for the cancellation timing assertion. The fixture was corrected to use unique
names; the recovery suite then passed. This was a test orchestration issue.

## Security and infrastructure corrections

All five migrations already matched remote history; none were reapplied. The
schema inspection confirms RLS, service-only operational RPCs and inaccessible
private input columns. Separate live authorization tests exercise disabled
accounts, current trusted roles, confirmation requirements, cancellation/retry
and lease fencing. Real account privileges are unchanged.

Prometheus requires an explicit `/prometheus` storage path. A one-shot helper
sets ownership on the two named monitoring volume roots. It has no network,
read-only root, only CHOWN capability and bounded resources; long-running
monitoring services run as non-root. Nothing recursively rewrites existing data.

An internal-only bridge did not expose monitoring ports through this Docker
Desktop setup. A separate monitoring UI bridge supplies loopback publishing;
the scrape network remains isolated. Prometheus uses basic authentication and
the application/worker metrics use a bearer token. Grafana requires login,
disables anonymous access/signup, telemetry and automatic plugin preinstallation.
Windows blocked host port 3000, so Grafana uses 127.0.0.1:13000.

## Resource and test procedure

Build sequentially. API and solo worker each have a 1 GiB hard limit and one CPU;
monitoring is optional. Initial memory shortages caused safe pauses. Stop unused
Docker services/Desktop while running native regression tests to release idle
VM/build memory. No unrelated application was stopped and no persistent volume was deleted. The user explicitly approved a 4 GiB WSL memory cap; no other WSL setting was changed. Do not run fault tests while another test shares the same accounts.

Use `backend.scripts.phase8_1_live` for real scans/controlled admission runs and
`backend.scripts.phase8_1_faults` only with the explicit integration override.
Substantial load never uses public registry APIs. These reserved accounts and
their temporary data must be removed after browser/integration tests.

## Final verification

The final report records 292 backend, 58 frontend, 3 registry and 63 unique browser
cases passing after corrections. All four actual-infrastructure load tiers ran.
Temporary accounts and associated private records/inputs/fixture audit rows were
removed; non-fixture data fingerprints matched. Both targets are healthy and five
Grafana screenshots were checked after chart rendering. An extra ad hoc Auth 401
was not reproducible in immediate/delayed rechecks; see auth-recheck.json.
