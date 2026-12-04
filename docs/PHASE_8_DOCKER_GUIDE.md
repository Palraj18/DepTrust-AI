# Phase 8 local Docker and Windows guide

Docker is optional. The verified native workflow uses the existing Python environment, Node/Vite, Supabase and the durable PostgreSQL polling worker. Linux containers provide Celery/Redis and optional monitoring. Nothing in this phase deploys the application.

## Current machine and manual prerequisites

The inspected laptop has approximately 15.68 GiB RAM, 12 physical/16 logical CPU cores and 79.84 GiB free onC at initial audit. WSL reports default version 2 but no Linux distribution. Docker Desktop, Engine, Compose and a Redis server are absent. WMI reports both a present hypervisor and firmware virtualization false; this mixed result is not sufficient reason to change BIOS settings automatically.

1. Save work and connect power. Download **Docker Desktop for Windows, x86-64** from the [official installation guide](https://docs.docker.com/desktop/setup/install/windows-install/).
2. Review the current Windows/WSL system requirements in that guide. Run `wsl --version` and `wsl --status` in a local terminal. If Docker requests a WSL update, run `wsl --update` yourself. Install/enable Windows features or restart only when you choose to do so; this repository does not do it automatically. Docker Desktop manages its own WSL backend; a separate Ubuntu account/distribution is not needed just to run these containers.
3. Run the installer interactively, select the **WSL 2 backend**, then start Docker Desktop. Use Linux containers. Complete any requested restart manually. A Docker account is not needed for this local project.
4. In a fresh PowerShell terminal, verify:

```powershell
docker version
docker compose version
docker info --format '{{.OSType}}'
```

The last command should print `linux`. If firmware virtualization is still reported unavailable by Docker, inspect Windows Task Manager's CPU virtualization indicator and follow the manufacturer's instructions yourself. Do not change BIOS based only on the WMI result above.

## Native mode

From the repository root, with the already configured ignored environment files:

```powershell
.\scripts\deptrust.ps1 environment
.\scripts\deptrust.ps1 start
.\scripts\deptrust.ps1 status
.\scripts\deptrust.ps1 logs
.\scripts\deptrust.ps1 restart -Service backend
.\scripts\deptrust.ps1 stop
```

Open `http://localhost:5173`. The API binds `127.0.0.1:8000`; the protected native worker scrape target binds `127.0.0.1:9101`. Enable `DEPTRUST_JOBS_ENABLED=true`, keep `DEPTRUST_JOB_BACKEND=native` and leave Redis URLs empty. A random backend-only metrics token is configured locally. Preserve existing Supabase keys; do not replace configured files with examples.

The script detects occupied ports, records process start times and command markers, and refuses to stop an unrelated/reused PID. Windows Python venv launcher children are also checked. `-Service backend|worker|frontend` supports individual starts/stops/restarts. Worker stop is cooperative and waits up to 220 seconds before returning a diagnostic instead of killing a shared worker. A stale `.runtime/processes.json` after power loss can be reviewed against `status`; remove that **record file only** after verifying every recorded process is gone. Do not delete input storage to resolve a process record issue. Application logs are in ignored `.runtime`; previous redirected logs are retained on restart.

Manual equivalent worker command: `.\.venv\Scripts\python.exe -m backend.app.jobs.worker`. Use only one native worker by default. Do not run Celery natively on Windows; [Celery documents Windows as unsupported](https://docs.celeryq.dev/en/stable/faq.html).

## Container mode after Docker installation

Stop native services first to release 5173/8000/9101. The setup helper creates private random Redis, Prometheus and Grafana credentials in LOCALAPPDATA, protected with a private ACL. `infra/.env` contains only the private directory path. The real secret files are excluded from Git, archives and build contexts.

```powershell
.\scripts\deptrust.ps1 stop
.\.venv\Scripts\python.exe -m backend.scripts.phase8_setup
docker compose --env-file infra/.env config --quiet
.\scripts\deptrust.ps1 docker-start
.\scripts\deptrust.ps1 docker-status
docker compose --env-file infra/.env logs --tail 50 backend worker
```

Monitoring is optional:

```powershell
.\scripts\deptrust.ps1 docker-start -Monitoring
```

Open the frontend at 5173, Grafana at `http://localhost:3000` and Prometheus at `http://localhost:9090`. Monitoring username is `deptrust`; retrieve the generated password locally from the private setup directory. Do not paste passwords into chats, screenshots or command arguments. Grafana uses a private provisioned Prometheus datasource. Both monitoring ports bind only loopback; Redis has no host port. The API and worker authenticate their separate scrape endpoints with mounted backend-only token files.

Stop without deleting data:

```powershell
.\scripts\deptrust.ps1 docker-stop
```

Ordinary shutdown never uses `down -v`, resets Supabase or deletes model/input/report volumes. Restart with the same secret directory and volumes. The setup helper preserves existing credentials; after rotating Supabase keys, update the matching private mounted key files locally and recreate affected services. Do not generate new Redis passwords over a running persisted broker without a planned coordinated rotation.

## Security and resource configuration

All six upstream image references have reviewed immutable digests in `research/phase8/pinned-images.json`; API/worker/frontend builds use pinned images, non-root users and secret-free contexts. ML artifacts are host-mounted read-only. API/worker share a private input volume. Redis broker enables AOF/every-second fsync and no eviction; the separate public cache uses bounded LRU and no persistence. PostgreSQL outbox/state remains authoritative if a broker message is lost.

Services drop Linux capabilities, enable no-new-privileges, limit CPUs/RAM/PIDs and rotate container logs. Native application boundary remains loopback-only; container mode explicitly permits only its configured internal hosts/subnets. Forwarded IP headers never authorize users. Backend image includes only required OS runtime libraries and caps BLAS/OpenMP thread counts. Images use the existing full Python pins to preserve model compatibility; the research preview dependencies therefore remain in that lock.

The full configured limits total several GiB. Leave adequate RAM for Windows and the browser; use the monitoring profile only when there is headroom. The app and monitoring Docker subnets are 172.29.80.0/24 and 172.29.81.0/24; change both Compose and matching trusted CIDRs if these conflict with local networks.

## Verification still required on this machine

Image builds, `compose config`, Linux wheel resolution, container networking/permissions, broker durability/outage recovery, real Redis TTL/stampede behavior, Prometheus scraping and Grafana rendering **have not run here** because Docker is absent. Static YAML/JSON/security tests do not replace those checks. After installation, verify readiness, queue a scan, refresh progress, cancel/retry, restart a worker and confirm a single saved report. Review `docker compose ps`, protected scrape targets and the five Grafana dashboards. Do not label Phase 8 distributed infrastructure fully verified until these pass.

Redis 8 offers AGPLv3/RSALv2/SSPLv1 licensing choices; Grafana OSS uses AGPLv3. Review their upstream terms before redistribution. This local academic setup uses unmodified published images and does not buy services or create external accounts. Docker Desktop's eligibility/terms are described in its official guide.


During final verification another project occupied the default ports. Keep it intact and use `./scripts/deptrust.ps1 start -ApiPort 8010 -FrontendPort 5180` for the current DepTrust checkout. Pass those same ports on individual restarts. The script configures explicit CORS and a validated loopback Vite proxy only for its own child processes. Current password login/scanning were verified on 5180; email-link callbacks require the chosen origin in the existing Supabase redirect allowlist before those email flows are used. Cloud redirect settings and email delivery were not changed/tested here.
