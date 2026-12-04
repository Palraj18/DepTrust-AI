# Phase 8.1 controlled infrastructure performance

Status: measurements pending completion. No production-capacity claim is made.

The real stack uses a single solo Celery worker, Redis delivery and caching, and
the existing hosted Supabase Auth/PostgreSQL project. The explicit integration
override supplies synthetic public registry/OSV responses. The normal public
cache is isolated from these fixtures using a separate Redis database.

Runs use 1, 5, 10 and, if available RAM permits, 25 concurrent authenticated
clients. Two reserved accounts share those clients. These are virtual-client
concurrency measurements, not 25 distinct accounts or a sustained production
benchmark. Owner pending-job limits and HTTP/database admission remain enabled.
Expected 429 responses are reported separately from unexpected failures.

Each accepted job is polled to a terminal state. Measured queue waiting and total
completion times come from actual PostgreSQL timestamps. Request throughput,
median and nearest-rank P95 refer to the bounded submission burst, while overall
elapsed time includes draining jobs and allowing a Prometheus scrape. Redis cache
ratios come from actual Prometheus counter deltas. Periodic Docker CPU/RAM and
host available-memory samples accompany each run; they are sampled observations,
not a guarantee of the absolute instantaneous peak.

Raw run evidence is saved as `research/phase8_1/{1,5,10,25}.json`. The final table
and accepted/completed/failed/cancelled/retrying reconciliation will be populated
from those files after the runs. A skipped unsafe run must be stated explicitly.

The laptop's memory pressure, the one-worker configuration, shared account
quotas, hosted database round-trip time and short run length limit generalization.
No hosted database capacity, production throughput or horizontal scaling claim
can be inferred from these tests.
