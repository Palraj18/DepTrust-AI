# Phase 8 controlled load report

Measured on 4 December 2026. This is a localhost fixture benchmark, not a production or real distributed-infrastructure capacity claim. [Raw JSON](test-results/phase8-load/summary.json), CSV/status files and selected source SHA256 fingerprints are retained.

## Workload and boundaries

Locust 2.48.0 uses an isolated locked environment. Real FastAPI routing, ES 256 verification, parsers, input storage, job execution and the frozen Random Forest run. PostgreSQL state and Auth account lookups are explicit in-memory/MockTransport fixtures; npm/PyPI/OSV are mocked. No hosted service receives benchmark load. Real PostgreSQL correctness, ownership, leases and retry backoff are tested separately against Supabase; real Redis/Celery capacity remains unverified.

Each synthetic user obtains a locally signed fixture identity, submits two-package queued hybrid scans, polls owned status, retrieves completed reports and mixes synchronous scans. The explicit test profile raises only the process-local scan/minute budget from 30 to 300. Global/per-owner pending limits, two-worker concurrency, owner admission, bounded HTTP/input handling and timed retry eligibility remain active in the fixture. Numeric library threads are capped at one. Auth-ramp and scan/status clients honor expected 429 backpressure, which is preserved in raw counts instead of mislabeled as a server failure.

Each level runs for 35 seconds in one persistent fixture server. Later levels inherit its warmed public/model caches, retained history and any pending retry work. This is a staged workload, not four independent cold-start trials. Repeated package identities and mocked services make results unsuitable for estimating unseen/large-project or production throughput.

## Actual HTTP results

| Concurrent users | Requests | Requests/s | Median ms | P 95 ms | Approx. P 99 ms | HTTP 429 | Unexpected HTTP failures | Peak API RSS MiB | Peak process CPU % |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 91 | 2.65 | 5 | 87 | 190 | 0 | 0 | 258.5 | 103.1 |
| 5 | 419 | 12.22 | 5 | 220 | 290 | 0 | 0 | 281.4 | 110.9 |
| 10 | 732 | 21.35 | 5 | 180 | 350 | 27 | 0 | 286.6 | 112.5 |
| 25 | 1713 | 49.97 | 5 | 42 | 390 | 135 | 0 | 284.4 | 112.5 |

Total: **2955 HTTP requests, 162 expected HTTP 429 responses, zero unexpected HTTP failures**. P 99 is approximate; the 1-user sample is too small for a strong tail estimate. CPU 100% represents one core and is process utilization, not whole-host utilization. RSS excludes unrelated applications and future containers. Raw CSVs separate intake, synchronous work, status/report retrieval and fixture identity requests.

A 202 response measures acceptance, not completed scanning. At higher levels, a larger share of responses are inexpensive polling/backpressure. The lower mixed HTTP median/P 95 at 25 users therefore does not mean expensive scans became faster.

## Background completion and cache evidence

These are cumulative snapshots at each level's end, not per-level completion counts. Only completed rows enter timing quantiles. Pending/retrying rows are explicitly retained in the snapshot and never counted as completed.

| End of level | Completed background jobs | Pending/retrying jobs | Failed jobs | Claim attempts | Queue wait median/P 95 ms | Completion wall time median/P 95 ms |
|---|---|---|---|---|---|---|
| 1 | 25 | 0 | 0 | 25 | 0.536/2.012 | 9.716/28.676 |
| 5 | 146 | 0 | 0 | 146 | 0.000/6.592 | 12.002/21.198 |
| 10 | 219 | 10 | 0 | 229 | 0.997/20.912 | 13.148/23.718 |
| 25 | 257 | 29 | 0 | 293 | 1.002/244.032 | 13.825/29.698 |

Across all levels, 286 background submissions were accepted: 257 completed and 29 remained in timed retry at the final snapshot; no job was marked failed. Those pending jobs reached the deliberately bounded development scan budget and wait for retry eligibility. The isolated fixture server is then stopped and its synthetic temporary inputs removed; this is not a persistence test or a claim that pending jobs finished. Actual durable recovery is verified separately against PostgreSQL.

The final process performed 4 mocked public upstream requests and 2911 actual ES 256-verified Auth lookups against the mock account provider. 1764/1768 evidence items (99.77%) used the **local transport cache**. This is not a measured Redis hit ratio.

Queue timestamps have finite resolution; a 0 ms median means near-immediate in-memory claiming. It does not establish zero PostgreSQL latency. Completion wall time covers real engine/model work through fixture report publication; raw input deletion follows. Retry wait is included where a completed job needed another attempt. Job snapshots and timings exclude work still pending.

## Failures found and fixed

The initial five-user run exposed deletion racing with quota enumeration, producing two 500 s. [Initial CSV](test-results/phase8-load/initial-storage-race-failures.csv) is preserved. Deletion now shares the quota lock; retry eligibility tolerates concurrent completion.

A subsequent higher run exposed Windows blocking CRT lock contention, producing five 500 s. [Initial CSV](test-results/phase8-load/initial-windows-lock-contention-failures.csv) is preserved. Local threads are serialized and cross-process OS locks use bounded nonblocking retries. Genuine contention returns sanitized 429 instead of an unhandled 500. Threaded two-store regression tests pass.

The initial 25-user ramp returned expected request-capacity 429 s; its client aborted instead of backing off. [Initial ramp CSV](test-results/phase8-load/initial-ramp-throttle-failures.csv) is retained. The corrected client retries with bounded delay/jitter; all 25 users participate in the final workload. Raw 429 counts remain visible.

Resource throttles now produce retryable job states with at least 60 seconds of backoff plus jitter in real PostgreSQL. The load fixture also respects timed retry eligibility rather than immediately consuming every attempt. The report includes background state counts so HTTP success cannot hide incomplete work. Worker metrics use persisted outcomes rather than assuming every transient failure schedules another retry.

## Resource safety and reproduction

Initial runs paused when RAM fell below the 1 GB startup threshold. The owner freed memory, and all four levels completed. The runner waits briefly for exited Windows working sets to be reclaimed, checks RAM before levels, records available host RAM and aborts an owned scenario below 512 MiB. Fifty users were deliberately not run under the laptop budget. No unrelated applications were stopped. After other projects took 8000/5173, only DepTrust's own native/browser processes were moved/stopped; the isolated workload uses 8001 and refuses occupied ports.

Keep native/browser services stopped during the benchmark, free adequate RAM, then run from the repository root:

```powershell
.\.venv\Scripts\python.exe -m backend.scripts.phase8_load
```

The script limits its target to its own localhost fixture server, owns its subprocess tree and removes only the verified synthetic temporary directory. Existing results are preserved when a run is resource-blocked. Package/source/model bytes are not downloaded or trained. Real Redis/Celery/Linux container performance and production scaling remain unverified until the documented prerequisites are installed.
