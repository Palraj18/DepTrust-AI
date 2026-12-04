# Local Docker and Windows guide (Phase 8.1)

Version 0.8.1 uses Docker Desktop, real Redis/Celery and the existing hosted
Supabase project. The native Windows polling worker remains supported. The
historical Phase 8 installation blocker is resolved; see PHASE_8_1_REPORT.md for
actual verification and PHASE_8_1_HANDOFF.md for complete operating instructions.

## Start locally

Run from the project root in PowerShell with Docker Desktop running:

```powershell
./scripts/deptrust.ps1 docker-start
./scripts/deptrust.ps1 docker-status
./scripts/deptrust.ps1 monitoring-start
```

The first command builds backend, worker and frontend sequentially. Existing
images can be started with `docker-start -NoBuild`. Builds require at least 3 GiB
available host RAM; subsequent startup requires at least 1 GiB. Monitoring has a
separate memory check. API and the one solo worker each have 1 GiB and one CPU.
Node image builds also bound V8 heap and compiler threads.

The user explicitly approved a 4 GiB WSL memory cap during Phase 8.1 after repeated
memory pressure. No CPU, swap or other WSL setting was changed. The approval and
effective-memory proof are under research/phase8_1/. Do not make further global
WSL changes automatically. Close unused applications if memory remains low.

| Service | URL |
| --- | --- |
| Frontend | http://localhost:5173 |
| API docs | http://127.0.0.1:8000/docs |
| Readiness | http://127.0.0.1:8000/api/v1/ready |
| Prometheus (basic auth) | http://127.0.0.1:9090 |
| Grafana (login) | http://127.0.0.1:13000 |

Windows blocked port 3000; Grafana's container still listens internally on 3000.
Only loopback host interfaces are published. Redis and worker metrics have no
host port. Use `-ApiPort` and `-FrontendPort` to select free alternate app ports;
existing processes are never killed to free a port. Changing the frontend origin
also requires corresponding exact Supabase callback allowlist entries.

## Stop, restart, logs and native mode

```powershell
./scripts/deptrust.ps1 docker-restart
./scripts/deptrust.ps1 docker-logs
./scripts/deptrust.ps1 monitoring-stop
./scripts/deptrust.ps1 docker-stop

# After Docker services are stopped:
./scripts/deptrust.ps1 start
./scripts/deptrust.ps1 status
./scripts/deptrust.ps1 restart
./scripts/deptrust.ps1 stop
```

Normal shutdown preserves named volumes. Do not add `-v` or run global volume
prune. Worker stop permits its bounded active task to finish; PostgreSQL leases
and reconciliation recover an interrupted process. Stale native PID records do
not authorize stopping an unrelated reused PID. Startup checks prevent duplicate
native/container services and occupied ports.

## Secrets, persistence and monitoring

`backend.scripts.phase8_setup` reuses configured modern Supabase keys and
privately generated infrastructure credentials in LOCALAPPDATA. `infra/.env`
contains only the private directory location and non-secret port choices. Images
exclude environment files, fixture credentials and model/data directories.
Frozen models are mounted read-only; the private input volume is shared by API
and worker. No additional PostgreSQL instance or migration reapply is needed.

Redis broker uses AOF/every-second fsync and no eviction. The separate bounded
public cache uses LRU. PostgreSQL is authoritative for jobs, attempts, events,
access, audit and report transactions. Broker messages contain job UUIDs only.

Long-running containers run non-root with dropped capabilities, no-new-privileges,
CPU/RAM/PID limits and rotated logs. A one-shot network-disabled helper has only
CHOWN capability to initialize monitoring volume-root ownership. Prometheus has
an explicit writable storage path and retention limits. Monitoring scrape traffic
uses an isolated bridge; a separate UI bridge permits loopback publishing.
Grafana disables anonymous signup, telemetry and automatic plugin installation.

Read the generated `prometheus_password` or `grafana_password` file locally when
signing in as `deptrust`. Never paste passwords into chat, image build arguments
or frontend variables. Application/worker metrics require a separate bearer token.
Prometheus provisions two authenticated scrape targets and Grafana provisions five
real dashboards. See the handoff for credentials, admin setup and email callbacks.

## Controlled test mode

`infra/compose.integration.yml` is an explicit local test override. It substitutes
only public registry/OSV responses and permits reserved test accounts after real
JWT/Auth/account checks. Real PostgreSQL, Redis and Celery remain enabled. Fixture
cache data uses Redis database 1; normal cache data uses database 0. Never use this
entrypoint for ordinary user scans. Restore normal services using the base Compose
file after tests. Reports, source inputs and SHAP are never placed in shared public
cache. Frozen model/dataset files and historical research evidence are unchanged.

All upstream base images remain digest-pinned. The container dependency lock also
includes Linux-only transitive dependencies while retaining every frozen ML
version. Dependency audits and actual build/runtime results are recorded in the
Phase 8.1 testing report. This is local verification, not a deployment or a
production capacity/security guarantee.
