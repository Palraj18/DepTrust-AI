# Phase 8 controlled load report

Measured on4 December2026. This is a localhost fixture benchmark, not a production capacity or real distributed-infrastructure claim. The authoritative current results are [summary.json](test-results/phase8-load/summary.json), with source SHA256 fingerprints and raw Locust CSV/status counts.

## Workload and isolation

Locust2.48.0 runs in a separate locked environment. The real FastAPI application, ES256 token verifier, parsers, durable-job execution engine and frozen Random Forest execute. PostgreSQL transactions and Auth account lookups are explicit in-memory/MockTransport fixtures; npm/PyPI/OSV are also mocked. Real Redis/Celery/PostgreSQL scaling is not exercised. No hosted services receive benchmark load.

Each synthetic user obtains a locally signed ES256 fixture identity, submits queued two-package hybrid scans, polls owned status, retrieves completed owned reports and mixes synchronous requests. The isolated test profile raises only the existing per-process scan/minute budget from30 to300; normal project settings and PostgreSQL limits are unchanged. Two workers execute concurrently. Requests, input storage and per-owner admission remain bounded. Only the specified localhost fixture port8001 is accepted; an occupied port is refused. The runner owns and stops its subprocess tree.

## Current corrected run

Each scenario is35seconds. The completed one-user run measured:

| Metric | Actual result |
|---|---|
| HTTP requests | 85 |
| Unexpected HTTP failures | 0 |
| Throughput | 2.45 requests/s |
| HTTP median | 11 ms |
| HTTP P95 | 180 ms |
| Recorded approximate P99 | 1694 ms; only85requests, not a robust tail estimate |
| HTTP status counts | {"200": 60, "202": 25} |
| Background jobs claimed/completed | 25 claimed; 25 completed; 0 pending at snapshot |
| Total saved fixture reports | 36 |
| Queue wait median / P95 | 0.000 / 4.010 ms |
| Background completion median / P95 | 21.213 / 127.109 ms |
| Mock public upstream requests | 4 |
| Actual ES256-verified Auth lookups | 84 |
| Evidence items served from local transport cache | 118/122 (96.72%) |
| API peak RSS | 261.9 MiB |
| API peak process CPU | 104.7%;100% represents one core |

Queue waiting time comes from fixture timestamps; a0ms median reflects timestamp resolution and almost-immediate in-memory claiming. It does not establish zero-latency PostgreSQL scheduling. Completion measures actual engine/ML work through fixture report publication; input deletion follows, but public calls/DB transactions are mocked. The evidence-cache share is **local transport evidence reuse**, not a measured Redis hit ratio. CPU/RSS covers the API/fixture workers in that process, not total Windows memory or future containers.

Raw CSVs distinguish synchronous HTTP work from queued intake and polling. A202 response is acceptance latency, not scan completion. Small repeated package identities warm local/model caches; the first request includes cold effects. No broad sustained-load or unseen-project/large-source capacity claim follows from this35-second workload.

## Failures found and corrected

The initial five-user run produced two500s when deletion raced with quota enumeration. [Initial failure CSV](test-results/phase8-load/initial-storage-race-failures.csv) is retained. Deletion now shares the quota lock.

A higher run exposed Windows CRT blocking-lock contention (`Resource deadlock avoided`), producing five500s. [Initial lock failure CSV](test-results/phase8-load/initial-windows-lock-contention-failures.csv) is retained. Storage now serializes local threads and uses bounded nonblocking cross-process lock attempts. Contention returns sanitized429 instead of an unhandled500. A threaded two-store regression covers concurrent put/read/delete operations.

The load run also revealed that background resource throttling was being labeled invalid input. Worker throttles now remain retryable, use at least60seconds of backoff plus jitter and preserve eligible input. This final behavior is verified by targeted tests and an actual PostgreSQL capacity/backoff/fencing test. Worker metrics now record persisted outcomes rather than assuming every transient failure schedules another retry.

## Remaining limits

The final corrected one-user run has no unexpected HTTP failures. Higher current-code5/10/25-user scenarios were not started after available RAM fell below the runner's1GB safety threshold; [latest-attempt.json](test-results/phase8-load/latest-attempt.json) records the blocker. Earlier5/10 runs are preserved under `pre-fix/` and are not represented as final passes.50users were deliberately not run on this memory-constrained laptop. Unrelated user applications were not closed.

Free at least2GiB RAM before the next run, keep native/browser services stopped during the benchmark, then execute:

```powershell
.\.venv\Scripts\python.exe -m backend.scripts.phase8_load
```

The runner checks RAM before each scenario and preserves existing evidence if blocked. Larger scenarios and real Redis/Celery container tests remain required before claiming distributed/load verification. No user or public-service load test should be inferred from these controlled fixtures.
