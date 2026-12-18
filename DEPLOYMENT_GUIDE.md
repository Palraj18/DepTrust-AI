# DepTrust AI production deployment guide

This guide deploys the existing application as a Docker Compose stack on an Oracle Cloud Infrastructure (OCI) Ubuntu ARM64 VM. It keeps the local `compose.yml` unchanged, builds the trusted v1/v2 ML inference files into the production image, and exposes only Caddy on ports 80/443. Redis, backend, worker, Grafana and Prometheus have no host-published ports.

> **Free-tier capacity:** OCI Always Free Ampere A1 currently provides up to 2 OCPUs and 12 GB RAM across the tenancy, subject to regional capacity and account limits. That CPU ceiling is below the earlier 4-vCPU workload recommendation. Start with 2 OCPUs/12 GB only for low-volume use; monitor queue delay and memory, and expect to throttle simultaneous project scans. OCI can reclaim idle free instances. See [OCI Always Free resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm).

## 1. Review and upload the repository to GitHub

Do this from the project directory on the development machine. Review staged changes before committing, especially the pre-existing `compose.yml` change that binds the local frontend to `0.0.0.0`; this guide's cloud deployment uses `compose.production.yml` instead.

```powershell
git status --short --branch
git diff -- compose.yml
git remote -v
git add --all
git restore --staged -- compose.yml
git diff --cached --check
git diff --cached --stat
git diff --cached --name-only
```

Confirm no `.env`, secret file, dataset, local scan upload, or private report is staged. The production inference artifacts under `deployment/models/` are deliberately included; training datasets remain excluded. If the staged list is correct:

```powershell
git commit -m "Prepare DepTrust AI for OCI ARM64 production"
git remote add origin https://github.com/Palraj18/DepTrust-AI.git
git push -u origin master
```

If `origin` already exists, inspect it and use `git remote set-url origin https://github.com/Palraj18/DepTrust-AI.git` instead of adding a second remote. Do not put a GitHub token in a remote URL. Authenticate with Git Credential Manager or SSH. If the remote already has commits, fetch and reconcile its history before pushing; do not force-push.

## 2. Create the OCI VM

In the OCI Console, select your tenancy's **home region**, create a VCN and public subnet, and launch an Ubuntu 24.04 LTS ARM64 image marked Always Free Eligible. Select `VM.Standard.A1.Flex`, initially allocate 2 OCPUs and 12 GB RAM, and use a boot volume of at least 60 GB (OCI Always Free requires at least 47 GB for an A1 boot volume). Check the quota and free-tier label before confirming. If the shape reports insufficient capacity, retry another availability domain or later; do not select a paid shape unintentionally.

Assign a public IPv4 address. In the subnet security list or VM network security group, allow TCP 22 only from your current public IP, and TCP 80/443 from the internet. UDP 443 is optional for HTTP/3. Do not allow inbound 8000, 3000, 6379, 9090 or 9101. Keep SSH private-key access restricted. Configure a DNS A record for the chosen domain to the VM public IPv4 address and wait for DNS propagation.

OCI Always Free details change; verify the live quotas, current eligibility and block-volume allocation in the Console before creating resources. Free capacity is not an availability guarantee.

## 3. Configure Ubuntu and install Docker

Connect as the default Ubuntu user (usually `ubuntu`) using your private SSH key:

```bash
ssh -i ~/.ssh/oci-deptrust.key ubuntu@YOUR_VM_PUBLIC_IP
sudo apt-get update
sudo apt-get install -y ca-certificates curl git openssl python3
```

Install Docker Engine and the Compose plugin from Docker's official Ubuntu apt repository. These commands follow the [Docker Engine Ubuntu installation guide](https://docs.docker.com/engine/install/ubuntu/):

```bash
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo \"${UBUNTU_CODENAME:-$VERSION_CODENAME}\") stable" | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
sudo usermod -aG docker "$USER"
```

Log out and reconnect so the Docker group membership applies, then verify:

```bash
docker version
docker compose version
docker buildx inspect --bootstrap
uname -m
```

`uname -m` must print `aarch64`. Treat Docker group access as root-equivalent; do not add untrusted users to it.

## 4. Clone securely and configure production

Use the repository's public HTTPS URL or GitHub SSH authentication. Never embed a personal access token in the clone URL.

```bash
git clone https://github.com/Palraj18/DepTrust-AI.git
cd DepTrust-AI
git status --short --branch
cp deployment/.env.production.example .env.production
chmod 600 .env.production
```

Edit `.env.production` and set `DEPTRUST_DOMAIN` to the exact public hostname (without scheme or path). Keep the provided private subnets unless they overlap your VCN or another Docker network. The default build platform is Linux ARM64. This file is ignored by Git.

Provision secrets interactively. The helper prompts without echoing the Supabase keys and generates Redis credentials and monitoring tokens. Values are never written to shell history or printed by the script:

```bash
chmod 700 scripts/prepare-production-secrets.sh
./scripts/prepare-production-secrets.sh
find deployment/secrets -maxdepth 1 -type f -printf '%f %m\n'
```

The secret directory is mode `700`; files are mode `444` so non-root application and Redis UIDs can read Compose file-backed secret mounts. The private parent directory protects them from other host users. The required keys are a Supabase `sb_secret_` server key and `sb_publishable_` browser-safe key. The URL is fixed in production Compose to this project's configured Supabase URL. Never copy the secret key into frontend build variables or publish `deployment/secrets/`.

## 5. Model artifact delivery and integrity

The production package includes only the three trusted v1 files and three trusted v2 files, including both SHAP background datasets. It does not include training datasets. The v1 active selection remains `synthetic-naming-v1`; v2 remains subject to the existing candidate and fallback checks.

Verify the package before building:

```bash
python3 - <<'PY'
import hashlib, json, pathlib
root = pathlib.Path('.')
for version, manifest in [
    ('phase6-naming-v1', 'trusted_artifacts.json'),
    ('phase6_1-naming-v2', 'trusted_advanced.json'),
]:
    expected = json.loads((root / 'backend/app/ml' / manifest).read_text())['files']
    for name, digest in expected.items():
        path = root / 'deployment/models' / version / name
        actual = hashlib.sha256(path.read_bytes()).hexdigest()
        assert actual == digest, f'hash mismatch: {version}/{name}'
        print(f'OK {version}/{name}')
active = json.loads((root / 'backend/app/ml/active_model.json').read_text())['active']
assert active == 'synthetic-naming-v1', active
print('Active model:', active)
PY
```

The hashes protect the exact trusted artifacts copied into the image. To refresh them in a future release, use the project's reviewed model-promotion workflow; do not casually replace files or edit the trusted manifests.

## Production configuration inventory

Set these non-secret values in `.env.production`: `DEPTRUST_DOMAIN`, `DEPTRUST_PROD_SECRET_DIR`, `DEPTRUST_PROD_APP_SUBNET` and `DEPTRUST_PROD_MONITORING_SUBNET`. `DEPTRUST_PLATFORM` is optional and defaults to `linux/arm64`.

Production Compose supplies `DEPTRUST_SERVICE`, `DEPTRUST_CORS_ORIGINS`, `DEPTRUST_TRUSTED_HOSTS`, `DEPTRUST_TRUSTED_PROXY_NETWORKS`, `DEPTRUST_INTERNAL_HOSTS`, `DEPTRUST_JOBS_ENABLED`, `DEPTRUST_JOB_BACKEND`, `DEPTRUST_JOB_INPUT_DIR`, `DEPTRUST_SUPABASE_URL`, `DEPTRUST_WORKER_METRICS_HOST`, and secret-file references for `DEPTRUST_SUPABASE_SECRET_KEY_FILE`, `DEPTRUST_SUPABASE_PUBLISHABLE_KEY_FILE`, `DEPTRUST_METRICS_TOKEN_FILE`, `DEPTRUST_REDIS_CACHE_URL_FILE`, and `DEPTRUST_REDIS_BROKER_URL_FILE`. The frontend uses same-origin `/api` routing and fetches its browser-safe Supabase config from the backend; no production `VITE_API_BASE_URL` or secret `VITE_` value is required.

The secret provisioning helper creates these files: `supabase_secret_key`, `supabase_publishable_key`, `metrics_token`, `redis_cache_url`, `redis_broker_url`, `redis_password`, and `grafana_password`. Prometheus and Grafana are optional and read monitoring secrets only when the monitoring profile is enabled.

## 6. Configure Supabase authentication and RLS

Do not apply migrations as part of deployment without a separate review and approval. Before launch, open the Supabase project dashboard and verify:

1. The intended project URL matches the URL fixed in `backend/app/config.py` and production Compose.
2. The browser publishable key and backend secret key are current, have the expected modern prefixes, and the backend key is server-side only. Rotate any key that may have appeared in a repository, terminal transcript or log.
3. Under **Authentication → URL Configuration**, set Site URL to `https://YOUR_DOMAIN` and allow the exact app callbacks used by `frontend/src/auth/supabase.js`: `https://YOUR_DOMAIN/auth/callback` and `https://YOUR_DOMAIN/auth/callback?next=%2Freset-password`. Add only required development URLs; avoid broad wildcard patterns in production. See [Supabase redirect URL guidance](https://supabase.com/docs/guides/auth/redirect-urls).
4. For Google OAuth, the Google provider is enabled and the Google OAuth client's callback is the Supabase project's documented callback URL (`https://<project-ref>.supabase.co/auth/v1/callback`). The app redirect must be on the Supabase allowlist.
5. Review the checked-in migrations in `supabase/migrations/` and confirm each is already applied to the production project. Do not infer live state from the files alone.
6. In a staging project first, test two separate non-admin users: each can read only their own profile/reports/jobs, cannot read or delete another user's data, and anonymous sessions cannot access authenticated history. Verify service-side writes use only the backend secret key. Confirm RLS is enabled on every user-owned table and inspect policies directly.
7. Test signup/sign-in, Google OAuth, callback handling, sign-out, token refresh, email confirmation and password reset on the exact production origin.

Do not disable RLS or put a service/secret key in the frontend to work around a denied query.

## 7. Build and start the production stack

From the repository root, validate Compose and build for the VM architecture. This build runs on ARM64; on an AMD64 workstation it uses Buildx/QEMU and may be slower.

```bash
docker compose --env-file .env.production -f compose.production.yml config --quiet
docker compose --env-file .env.production -f compose.production.yml build --pull
docker compose --env-file .env.production -f compose.production.yml up -d
docker compose --env-file .env.production -f compose.production.yml ps
```

Only Caddy binds host ports 80/443. Caddy obtains and renews HTTPS certificates automatically after DNS and inbound firewall rules are correct. Do not enable the optional monitoring profile until baseline service health is confirmed. For monitoring:

```bash
docker compose --env-file .env.production -f compose.production.yml -f compose.monitoring-access.example.yml --profile monitoring up -d
ssh -L 13000:127.0.0.1:13000 ubuntu@YOUR_VM_PUBLIC_IP
```

Grafana and Prometheus remain private. The optional overlay binds Grafana to host loopback only; the SSH tunnel makes it available at `http://localhost:13000`. Prometheus has no public or host port. Do not expose monitoring ports to the internet.

## 8. Production verification

Run these checks after Caddy has issued a certificate:

```bash
curl --fail --show-error "https://YOUR_DOMAIN/api/v1/health"
docker compose --env-file .env.production -f compose.production.yml ps
docker compose --env-file .env.production -f compose.production.yml logs --tail=100 backend worker frontend caddy
docker stats --no-stream
```

Then verify in the UI and application logs:

- An unauthenticated scan and a representative manifest/project scan complete; limits and partial-failure behavior are understandable.
- The ML status reports the expected active v1 model. Exercise both a prediction and local SHAP explanation; confirm the response reports an available model and additive explanation values.
- Submit a Celery-backed project scan, observe queued/running/completed job states, then verify job input cleanup/retention behavior.
- Sign in and save a scan, reload scan history, export a report, and verify another user cannot access it.
- Confirm Redis broker persistence across a planned host reboot and verify Redis cache loss only causes recomputation.
- Measure peak memory/CPU during realistic concurrent scans and project uploads, and check queue latency. OCI Always Free's two OCPU limit means use conservative concurrency; lower `DEPTRUST_PROJECT_ACTIVE_SCANS` / scan admission settings using a reviewed Compose override if the VM is pressured.
- Perform a planned restart only during a maintenance window and verify health checks, broker recovery, job state, Caddy certificate persistence and scan-history availability afterward.

The automated local test suite is not a substitute for live OAuth, RLS or cloud workload verification.

## 9. Backups and recovery

Supabase scan history lives in Supabase; use its project backup/export facilities and verify recovery separately. The local named volumes preserve Celery inputs, Redis broker AOF, Redis cache, Grafana, Prometheus and Caddy certificate state. The cache can be rebuilt; broker/job inputs and Caddy state are operationally important. Backups contain potentially sensitive job input and monitoring data: encrypt them, restrict access and define retention. Keep an encrypted offline copy of `.env.production` and `deployment/secrets/` separately from the VM backups; never put plaintext secrets in Git or a general backup archive.

Check actual volume names with `docker volume ls` before copying. A basic online archive example (installing Alpine if needed) is:

```bash
mkdir -p backups
chmod 700 backups
docker run --rm -v deptrust-production_redis-broker:/source:ro -v "$PWD/backups:/backup" alpine:3.22 tar -czf /backup/redis-broker-$(date -u +%Y%m%dT%H%M%SZ).tgz -C /source .
docker run --rm -v deptrust-production_job-inputs:/source:ro -v "$PWD/backups:/backup" alpine:3.22 tar -czf /backup/job-inputs-$(date -u +%Y%m%dT%H%M%SZ).tgz -C /source .
docker run --rm -v deptrust-production_caddy-data:/source:ro -v "$PWD/backups:/backup" alpine:3.22 tar -czf /backup/caddy-data-$(date -u +%Y%m%dT%H%M%SZ).tgz -C /source .
```

Broker persistence uses append-only files. For a recovery, stop the production stack in a maintenance window, preserve the old volumes, restore archives into the corresponding named volumes, then start the stack and verify broker, worker and job state before reopening traffic. Never use `docker compose down -v` for routine updates; `-v` deletes persistent volumes.

## 10. Updates and redeployment

Review upstream changes and the staged diff, back up persistent data, then update from the intended branch:

```bash
git status --short --branch
git fetch origin
git pull --ff-only origin master
docker compose --env-file .env.production -f compose.production.yml config --quiet
docker compose --env-file .env.production -f compose.production.yml build --pull
docker compose --env-file .env.production -f compose.production.yml up -d
docker compose --env-file .env.production -f compose.production.yml ps
```

Use a separately reviewed migration procedure for any Supabase schema change. Keep the previous image tags and backups until health, authentication, scans, ML/SHAP and jobs are checked on the new version.

## 11. Troubleshooting

- **Compose says domain or secret missing:** confirm `.env.production` exists, has mode 600, and the secret directory has all seven expected files. Do not display their contents while troubleshooting.
- **Caddy cannot issue HTTPS:** check the A record, public IPv4, OCI ingress rules for 80/443, system time and Caddy logs. Remove stale incorrect DNS records.
- **Backend returns 403:** check `DEPTRUST_TRUSTED_HOSTS`, app network subnet, the frontend Nginx `Host` forwarding, and exact HTTPS CORS origin. Do not add `*` origins or trust all networks.
- **No ML predictions/SHAP:** check the health/status response, packaged artifact hashes, dependency versions and active model registry. Do not promote v2 as a workaround.
- **Celery jobs remain queued:** check backend/worker health, Redis broker health, secret URL hostnames, shared `job-inputs` volume and worker logs.
- **ARM build fails in pip install:** the lock requires binary wheels. Record the failing package and architecture. Do not remove pinned dependencies or install from source without validating model compatibility and producing a reviewed lock update.
- **Memory or CPU pressure:** inspect `docker stats`, job queue depth and logs. Reduce admission/concurrency via a production override, or move to a paid VM with more CPU; do not assume free-tier quotas satisfy high concurrency.
- **Supabase auth fails:** verify modern key type, project URL, provider callback, Site URL, redirect allowlist, applied RLS policies and browser clock. Never log or paste secret values into an issue.

## 12. Current migration/RLS review boundary

The repository contains migrations for identity and verified reports, project reports, durable jobs/operations, request capacity and RLS helper restrictions. This guide intentionally does not execute SQL or alter the live database. A project owner must verify applied migration versions and policy behavior in the target Supabase project before enabling production traffic.
