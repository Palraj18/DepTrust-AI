# Phase 8.1 controlled infrastructure performance

All four controlled runs passed on 2026-12-05. No production-capacity claim is made.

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

Raw run evidence is saved as `research/phase8_1/{1,5,10,25}.json`. The results below are generated from those files. All four tiers ran; none was skipped.

The laptop's memory pressure, the one-worker configuration, shared account
quotas, hosted database round-trip time and short run length limit generalization.
No hosted database capacity, production throughput or horizontal scaling claim
can be inferred from these tests.

## Actual results

| Clients | Accepted / completed | Expected 429 | Submission RPS | Median / P95 (s) | Median queue / total completion (s) | Public cache hits |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 / 1 | 0 | 0.485 | 2.063 / 2.063 | 1.947 / 2.635 | 0% |
| 5 | 5 / 5 | 0 | 2.500 | 1.672 / 2.000 | 9.863 / 10.467 | 100% |
| 10 | 10 / 10 | 0 | 4.354 | 1.922 / 2.281 | 13.307 / 13.900 | 100% |
| 25 | 10 / 10 | 15 | 5.654 | 3.312 / 3.813 | 8.993 / 9.647 | 100% |

Reconciliation: **41 submissions = 26 accepted + 15 expected throttles**. All 26
accepted jobs completed. Failed, cancelled, expired, pending and pending-retry
counts were zero for these load runs. Intentional cancellation/failure fixtures
from recovery testing are separate. All 26 completed jobs and their report links
survived full container/network recreation with persistent volumes retained.

The first public-cache run was cold; subsequent runs were warm. These are short
submission bursts plus job draining, not sustained traffic measurements. Latency
and RPS include throttled responses; polling traffic is observed in resource
samples but is not included in submission RPS.

| Clients | Maximum sampled container RAM (MiB) | Maximum summed container CPU (%) | Minimum host available RAM (MiB) |
| --- | --- | --- | --- |
| 1 | 948.1 | 78.74 | 2131.9 |
| 5 | 929.2 | 49.48 | 1917.1 |
| 10 | 935.5 | 59.45 | 1802.4 |
| 25 | 932.3 | 120.47 | 2491.7 |

Docker CPU 100% represents one logical CPU; the table sums the observed service
percentages, rather than presenting them as a percentage of all 16 host CPUs.
Container RAM excludes Docker/WSL overhead. The separately measured host minimum
includes that overhead and other applications. No heavy run began below its RAM
guard. The explicitly approved 4 GiB WSL memory cap made these runs feasible.

The CSV and JSON summaries preserve the rounded table values; per-run JSON holds
full precision, job identifiers, timestamps-derived durations and every resource
sample. No result was extrapolated into a production capacity estimate.
