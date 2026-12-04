# Phase 8 architecture — version 0.8.0

Verified locally on 4 December 2026. PostgreSQL is authoritative. Redis is transport and a disposable public-intelligence cache, never the only copy of job history. The native Windows worker uses the same execution engine as the Linux Celery worker.

```mermaid
flowchart LR
  U[Verified user] --> A[FastAPI intake and ownership checks]
  A --> I[Private bounded input store]
  A --> P[(Existing Supabase PostgreSQL)]
  P --> R[Outbox relay]
  R --> B[(Redis broker: AOF, no eviction)]
  B --> W[Linux Celery solo worker]
  P --> N[Native Windows polling worker]
  W --> E[Shared scan engine]
  N --> E
  E --> C[(Separate public Redis cache)]
  E --> V[Bounded registries, OSV and public GitHub]
  E --> M[Hash-verified frozen naming model]
  E --> T[Lease-fenced transactional report publication]
  T --> P
  P --> S[Owner-authenticated SSE and polling]
  S --> U
```

## Transaction boundaries

Intake validates existing parser/schema limits, writes an owner-scoped UUID input file and submits its reference/hash to PostgreSQL. An owner/idempotency-key uniqueness constraint prevents duplicate submissions; a conflicting hash returns 409. An ambiguous database timeout retains the input until its one-hour TTL because the submission may have committed. Duplicate references are cleaned safely.

The job row is the durable outbox. The relay sends only a job UUID, using JSON serialization. It republishes eligible undelivered jobs; publication and acknowledgement can repeat. Claiming uses an advisory transaction lock, row locks, `SKIP LOCKED`, current account authorization and global/per-owner limits. A worker receives a fresh UUID lease and an attempt record. PostgreSQL decides whether the message may execute.

The engine stages report data in memory. It does **not** save an early report through a separate HTTP request. The final RPC locks the job, checks its lease/expiry, owner access and cancellation, assigns the report ID equal to the job ID, calls the existing verified-report function and commits the report and terminal state together. Duplicate/stale deliveries cannot publish a second report. Completed private artifact JSON is stored outside the exposed schema. Deleting an original report clears artifact provenance and revokes artifact retrieval.

## Lifecycle and recovery

| State | Permitted next states |
|---|---|
| queued / retrying | running, cancelled, expired |
| running | retrying, completed, completed_partial, failed, cancellation_requested, cancelled, expired |
| cancellation_requested | cancelled |
| terminal | no lifecycle transition; retry creates a new job |

An immutable-identity trigger checks transitions and progress bounds. Revisioned events record changes. Heartbeats renew a 45-second lease every 5 seconds. An expired lease closes the old attempt; reconciliation retries at most three total attempts or expires/fails the job. Transient failures use exponential backoff plus jitter. Invalid/expired input is not retried indefinitely. Manual retry preserves the previous job/attempt history and reuses only an available, unexpired input.

Cancellation is cooperative. Queued cancellation removes input promptly; running cancellation is fenced at heartbeat/final publication. Async timeouts bound execution to 180 seconds by default. An already running bounded parser thread may finish after cancellation, but cannot publish a stale report. Native stop waits for the current job; Celery uses warm shutdown with a 210-second Compose grace period. After a machine/API/worker restart, PostgreSQL reconciliation and outbox delivery recover outstanding work without an in-memory resume token.

## Limits and retention

Defaults:100 outstanding jobs globally, 5 per owner, 2 running background jobs globally, 1 per owner. `public.operational_settings` is writable only through trusted database/operator access. Expensive legacy synchronous APIs use separate atomic PostgreSQL admission slots:2 global, 1 per owner; a five-minute request deadline and six-minute crash expiry. Redis outages never remove these essential limits.

Raw temporary input:16 MiB encoded job input maximum, 256 MiB global, 64 MiB per owner, one-hour TTL. Existing ZIP/path/file-count/parser/network/dependency/request limits remain active. Inputs use private Windows ACLs or POSIX 0700/0600, exclusive writes, filesystem locking, random UUIDs, reparse/symlink checks, hashes and fsync. Input references, hashes and leases are excluded from authenticated table column grants and API output. Completed/cancelled/permanently failed inputs are cleaned; transient failure inputs remain only for bounded retries. Orphans expire automatically.

Terminal job/event/attempt history is retained 30 days; immutable reports remain under the existing owner history policy. Worker heartbeats expire after 7 days; rate windows after 1 day; administrative audit after 90 days. Reconciliation performs this retention without resetting the database or deleting real accounts. Owner listing supports bounded `limit`/`offset` plus indexed owner/time ordering; the UI defaults to the latest 100 jobs. Administrative lists are bounded to 50 matching users/100 recent jobs/audit events.

## Intelligence and model caching

Redis cache and broker run as separate authenticated instances with distinct memory/eviction policies. Public metadata uses schema/version namespaces, SHA256 keys, bounded JSON, original verification timestamps, conservative 30-second negative caching and configurable successful TTL. Network/advisory failures are never cached as missing/safe findings. Local ref-counted locks plus expiring Redis token locks reduce duplicate fetches; Redis failure falls back to bounded local transport caching.

Registry/version/OSV responses also cover verified similarity candidate checks. Only immutable **public GitHub tree metadata** is suitable for shared caching; branch/commit resolution stays fresh and source blobs are excluded. Naming predictions are cached only for registry-confirmed public identities, keyed by the frozen model metadata/version and normalized identity. Unverified/private names, uploaded source, report contents, credentials and SHAP payloads are excluded. Admin invalidation clears public/ML namespaces without touching the broker.

The active model remains Random Forest `synthetic-naming-v1`; the Phase 6.1 Linear SVM remains a research preview. No training or promotion occurred. API and worker cache their trusted model once per process. A separate worker scrape target avoids incorrect process-counter aggregation; the supported Celery topology is one solo process per worker container, with PostgreSQL bounding total claims.

## Access and availability

JWT verification, confirmed account lookup and fresh trusted role/disable checks apply to private routes. User-editable metadata never grants roles. RLS scopes authenticated jobs, attempts, events and reports to their owner; service-only RPCs control writes. Admins see operational metadata, not automatic access to private evidence/source. Authenticated fetch-SSE carries credentials in headers, emits real stage/count snapshots with heartbeats and reconnects to persisted state; polling remains available.

Native mode is verified against the real Supabase project. Real Redis/Celery/Docker/Prometheus/Grafana integration remains blocked by absent Docker/Redis and is not established by the isolated fixture load tests. See the testing and Docker guides.


Final cache invalidation uses a service-only PostgreSQL generation counter. Each API/worker synchronizes it before a future scan, changes public/model cache namespaces and clears its bounded local metadata cache. Redis key cleanup is best effort; logical invalidation still works during a Redis outage. Immutable historical reports are unaffected. A separate protected gauge reports the last observed generation (zero before synchronization).
