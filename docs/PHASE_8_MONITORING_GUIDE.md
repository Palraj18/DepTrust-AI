# Phase 8 monitoring

Monitoring is optional and local. The native API/worker expose protected Prometheus text; the Docker monitoring profile provisions Prometheus and five Grafana dashboards. Container rendering/scraping is not verified on this laptop until Docker is installed.

## Targets and authorization

| Target | Purpose | Access |
|---|---|---|
| API `/api/v1/live` | Process liveness | Loopback/internal boundary, no private state |
| API `/api/v1/ready` | DB, model, current workers and required broker | Returns 503 when a critical configured dependency fails |
| API `/api/v1/operations/health` | Workspace health | Current verified account required |
| API `/metrics` | API/process counters plus authoritative queue state | Backend-only bearer metrics token |
| Worker `:9101/metrics` | Separate worker process counters/histograms/RSS/CPU | Same protected token, native loopback or internal container network |
| Prometheus `:9090` | Metrics storage/query | Loopback, generated basic-auth password |
| Grafana `:3000` | Provisioned dashboards | Loopback, generated password, anonymous access/signup disabled |

Readiness is memoized for 10 seconds to avoid probing Supabase per browser render. Native Redis cache is optional; a missing cache reports degraded optional functionality while database limits remain active. In Celery mode the broker is required. A missing/stale worker heartbeat makes readiness false when durable jobs are enabled. Public health output excludes secrets, private reports and connection URLs.

Never put the metrics token in a URL, screenshot or dashboard JSON. `phase8_setup` writes private mounted token/basic-auth files. Prometheus reads the token file; Grafana uses a private datasource file generated outside the repo. Prometheus health uses authenticated `promtool check ready`; Grafana health uses its actual HTTP `/api/health` endpoint. See [promtool authentication](https://prometheus.io/docs/prometheus/latest/configuration/promtool/) and [Grafana provisioning](https://grafana.com/docs/grafana/latest/administration/provisioning/).

## Metrics and interpretation

Counters: HTTP responses, worker attempt outcomes, cache results and external errors. Histograms: HTTP/public request duration, queue wait, worker attempt wall time, naming inference and genuine SHAP duration. Gauges: jobs by persisted state, recent worker count, trusted active model availability, actual process RSS and process CPU percentage since the previous scrape.

HTTP route labels use matched templates, not full URLs/UUIDs. Methods are bounded to standard names/OTHER. External origins and failure reasons are bounded. There are no labels for users, packages, repositories, report IDs or email addresses. API queue gauges explicitly reset absent states to zero; completed-job gauges are retained-history counts, not completion-rate counters. Worker outcome counters reset on worker restart; durable attempts do not. CPU is per-process utilization and can exceed 100% when multiple cores run; this is not total-host utilization.

The supported Celery mode is one **solo** process per worker container. Each worker has its own scrape target; do not turn on prefork/multiple Uvicorn workers and assume these registries aggregate correctly. Additional replicas require explicit scrape targets/service discovery. PostgreSQL global claim limits still apply across replicas. No container-host exporter or privileged Docker socket is mounted; container-wide host metrics are therefore not claimed.

The admin overview includes current-API-process external/cache failures and HTTP 429 counts, clearly labeled as resetting on restart. Durable job errors and attempts supply worker failure evidence. Browser progress reports actual stages and processed/total counts only when known; no simulated percentages appear.

## Provisioned dashboards

Files `infra/grafana/dashboards/1.json` through `5.json` cover application availability/throughput/latency/errors; queues/workers/attempt times; cache and registry/OSV/GitHub performance; inference/SHAP/model availability; process CPU/RSS. All panels reference real registered metric names or Prometheus `up`. They contain no static demonstration data. Missing series remain absent until the operation occurs; zero/missing data must not be described as successful work.

Prometheus retains at most 7 days/256 MB. Compose logs rotate at 10 MB with three files per service. Native scripts retain the preceding redirected logs on restart in ignored `.runtime`; review/rotate long-running native logs locally. Operational audit is separate in PostgreSQL with 90-day retention. Never log passwords, JWTs, backend keys, source or report bodies.

## Failure checks after installation

Queue a controlled fixture, inspect API and worker targets independently, then stop/restart the worker and verify heartbeat readiness and stale lease recovery. Stop only the public cache to verify bounded local fallback and still-enforced PG quotas. Stop the broker to verify jobs remain durably queued and relay after recovery. Check dashboards against raw protected metrics rather than expecting populated example charts. These real container/outage experiments remain blocked here; fixture tests establish fallback logic only.


`deptrust_cache_generation{service}` reports the last PostgreSQL generation observed by that process; zero means it has not synchronized yet. API and worker refresh it before scans. The native integration check verifies propagation across both actual processes and verifies that historical report contents remain unchanged.
