# DepTrust AI: Vercel + Render Deployment Guide

This guide describes a personal/demo deployment with the Vercel Hobby frontend, a single Render Free FastAPI web service, and the existing Supabase project for Auth, database, scan history, and private temporary job inputs. The Vercel Hobby plan is limited to personal, non-commercial use. Render Free is for hobby/testing, not production: the web service has 0.1 CPU and 512 MB RAM, sleeps after 15 minutes without inbound traffic, has an ephemeral filesystem, and runs only one instance. The first request after sleep can take about a minute. Confirm current plan terms before proceeding: [Vercel Hobby](https://vercel.com/docs/plans/hobby), [Render Free](https://render.com/docs/free), [Render compute plans](https://render.com/docs/compute-plans).

> **Current availability observation (25 December 2026):** the Vercel frontend and proxied API process-health endpoint returned HTTP 200. The proxied readiness endpoint returned HTTP 503 (`ready: false`): database and worker checks were healthy, the model check was false, the optional cache was unavailable, and the broker check was null. The Vercel rewrite in `frontend/vercel.json` targets `https://deptrust-ai.onrender.com`; no hosting configuration was changed during this documentation review.

## Architecture

- Vercel serves the existing React/Vite build from `frontend/`. Its `/api/*` rewrite proxies requests to the Render API, so the browser uses same-origin API URLs.
- Render builds `infra/backend.render.Dockerfile`, packages the trusted synthetic-naming v1/v2 artifacts and their SHAP background data, and runs Uvicorn on Render's `PORT`.
- Supabase remains the source of truth for Google Auth, account-scoped reports, history, job state, and leases.
- The Render profile uses the existing native Supabase job queue and an opt-in single-process poller. It does not run Celery or a Redis service. The Python Redis client remains installed because other backend modules import it; without a Redis URL the app uses its bounded in-process cache.
- Job inputs are stored in a private Supabase Storage bucket for one hour, so Render restarts and spin-downs do not erase queued payloads. Supabase Storage Free currently includes 1 GB and a 50 MB maximum object size; DepTrust caps each payload at 16 MB and temporary storage at 256 MB total / 64 MB per account. See [Supabase Storage pricing](https://supabase.com/docs/guides/storage/pricing) and [upload limits](https://supabase.com/docs/guides/storage/uploads/file-limits).

This profile is not a durable production service. Render can restart it at any time, and the free CPU budget is a material constraint for source/project scans. Use a paid or better-sized host if the service must be continuously available or handle sustained workloads.

## 1. Local preflight and secret scan

From PowerShell in the project root:

```powershell
git status --short
git diff --check
$repoPath = (Get-Location).Path
docker run --rm --mount "type=bind,source=$repoPath,target=/repo,readonly" zricethezav/gitleaks:v8.30.1 dir /repo --redact --no-banner
docker run --rm --mount "type=bind,source=$repoPath,target=/repo,readonly" zricethezav/gitleaks:v8.30.1 git /repo --redact --no-banner
```

The directory scan covers the working tree; the Git scan checks repository history. `--redact` prevents secret values from being printed. If a real credential is found, rotate it at its issuer and remove it from history before uploading. `.env` files are ignored by Git; keep them out of `git add` regardless.

Check the tracked model artifacts against their source-controlled SHA-256 manifests:

```powershell
Get-FileHash deployment/models/phase6-naming-v1/model.joblib -Algorithm SHA256
Get-FileHash deployment/models/phase6-naming-v1/background.npz -Algorithm SHA256
Get-FileHash deployment/models/phase6-naming-v1/metadata.json -Algorithm SHA256
Get-FileHash deployment/models/phase6_1-naming-v2/model.joblib -Algorithm SHA256
Get-FileHash deployment/models/phase6_1-naming-v2/background.json -Algorithm SHA256
Get-FileHash deployment/models/phase6_1-naming-v2/metadata.json -Algorithm SHA256
```

Compare each value with `backend/app/ml/trusted_artifacts.json` (v1) and `backend/app/ml/trusted_advanced.json` (v2). Existing research evidence stays in the Git repository; the Render image excludes `datasets/` and copies only selected research outputs plus the required inference artifacts. Do not add new training corpora to the deployment image.

Run the local checks before uploading:

```powershell
Push-Location frontend
npm ci
npm test
npm run lint
npm run build
Pop-Location

python -m pytest backend/tests
docker build --platform linux/amd64 -f infra/backend.render.Dockerfile -t deptrust-ai-render-audit .
docker run --rm --entrypoint python deptrust-ai-render-audit -c "from backend.app.ml.lifecycle import get_active_model; model = get_active_model(); print(model.status()); assert model.available; result = model.predict('npm', 'synthetic-example', explain=True); assert result.get('shap', {}).get('contributions')"
```

The Render runtime lock intentionally omits pytest and Celery. The Docker command is a packaged ML/SHAP smoke test; run the complete backend tests from the repository environment with its test dependencies installed. Source/training-evidence tests that require files excluded from the runtime image should not be treated as runtime smoke tests. A successful local build does not reproduce Render's 0.1 CPU quota; use the production verification checklist below after the service is available.

## 2. Upload to GitHub

First review `git status --short` and `git diff`, then run the secret scans above. The commands below are documented for your later upload; they have **not** been run here.

```powershell
git add -A
git diff --cached --check
git diff --cached
git commit -m "Prepare Vercel and Render deployment"
git branch -M main

$origin = git remote get-url origin 2>$null
if ($LASTEXITCODE -eq 0) {
  git remote set-url origin https://github.com/Palraj18/DepTrust-AI.git
} else {
  git remote add origin https://github.com/Palraj18/DepTrust-AI.git
}

git remote -v
git push -u origin main
```

Review the staged diff carefully before committing: `git add -A` stages all current project changes, including pre-existing local Compose edits. Do not stage `.env`, local auth data, private scan reports, or downloaded datasets. This guide does not push anything.

## 3. Create the Render backend

To clone the repository on a new machine without embedding a token in the URL, authenticate with GitHub's browser-based CLI flow and use HTTPS:

```powershell
gh auth login --hostname github.com --git-protocol https --web
git clone --filter=blob:none --single-branch --branch main https://github.com/Palraj18/DepTrust-AI.git
Set-Location DepTrust-AI
git remote -v
git status --short
```

If GitHub CLI is not installed, run `git clone https://github.com/Palraj18/DepTrust-AI.git` and complete Git Credential Manager's sign-in prompt. Never put a personal access token in the clone URL, PowerShell history, or a committed file.

1. Sign in to Render and choose **New → Blueprint**. Connect `Palraj18/DepTrust-AI` and select branch `main`.
2. Use the repository-root `render.yaml`. Review that the only resource is `deptrust-ai-api`, runtime Docker, plan Free. `autoDeployTrigger: off` prevents a Git push from silently redeploying it.
3. Before the first deploy, create the private Storage bucket described in the Supabase section below and configure all required environment variables. The app checks the bucket during startup; it will not become healthy until that bucket exists and the server-only key works.
4. Confirm the service URL is `https://deptrust-ai.onrender.com`, matching the current Vercel rewrite. If Render assigns a different hostname, update the destination in `frontend/vercel.json` to that exact URL and commit the change before deploying Vercel.

Dashboard settings if creating a Web Service manually:

| Setting | Value |
| --- | --- |
| Runtime | Docker |
| Branch | `main` |
| Root directory | repository root |
| Dockerfile path | `infra/backend.render.Dockerfile` |
| Docker context | `.` |
| Plan | Free |
| Health check path | `/api/v1/health` |
| Docker command | leave blank; use the Dockerfile `CMD` |
| Auto deploy | Off until you choose to redeploy |

Render's Docker build uses the pinned Python 3.11 slim image and `backend/requirements-render.lock.txt`. The exact local build command is:

```powershell
docker build --platform linux/amd64 -f infra/backend.render.Dockerfile -t deptrust-ai-render .
```

The container start command is set in that Dockerfile:

```text
sh -c "exec uvicorn backend.app.main:app --host 0.0.0.0 --port ${PORT:-10000} --no-proxy-headers --no-access-log --limit-concurrency 8 --timeout-keep-alive 5"
```

Render provides `PORT` and `RENDER_EXTERNAL_HOSTNAME`. Do not replace the command with a multi-worker Uvicorn/Gunicorn command on the free instance; the in-process queue poller and 512 MB memory limit assume one application process.

### Render environment variables

Set these in **Render → deptrust-ai-api → Environment**. Do not commit their values to GitHub.

| Name | Required value or purpose |
| --- | --- |
| `DEPTRUST_DEPLOYMENT_MODE` | `public` |
| `DEPTRUST_CORS_ORIGINS` | JSON array containing the exact production Vercel origin, e.g. `[` + `"https://<your-project>.vercel.app"` + `]`; no wildcard |
| `DEPTRUST_SUPABASE_URL` | Existing project URL: `https://<your-project>.supabase.co` |
| `DEPTRUST_SUPABASE_PUBLISHABLE_KEY` | Existing modern `sb_publishable_...` key; used by the public-config endpoint and token verifier |
| `DEPTRUST_SUPABASE_SECRET_KEY` | Existing modern `sb_secret_...` key; server-side only, never expose to Vercel or the browser |
| `DEPTRUST_JOBS_ENABLED` | `true` |
| `DEPTRUST_JOB_BACKEND` | `native` |
| `DEPTRUST_INLINE_JOB_WORKER` | `true` |
| `DEPTRUST_JOB_INPUT_BACKEND` | `supabase_storage` |
| `DEPTRUST_JOB_INPUT_BUCKET` | `deptrust-job-inputs` |
| `DEPTRUST_MAX_CONCURRENCY` | `2` |
| `DEPTRUST_MAX_ACTIVE_SCANS` | `1` |
| `DEPTRUST_MAX_ACTIVE_REQUESTS` | `4` |
| `DEPTRUST_PROJECT_MEMORY_BYTES` | `100663296` (96 MiB parser subprocess budget) |
| `DEPTRUST_PROJECT_ACTIVE_SCANS` | `1` |
| `DEPTRUST_PROJECT_PARSE_SECONDS` | `20` |
| `DEPTRUST_PROJECT_INTELLIGENCE_SECONDS` | `40` |
| `DEPTRUST_JOB_POLL_SECONDS` | `20` |
| `DEPTRUST_TRUSTED_HOSTS` | Optional JSON array for an exact custom API hostname; the Render `onrender.com` hostname is read and validated automatically |

Do not set `DEPTRUST_REDIS_BROKER_URL` or `DEPTRUST_REDIS_CACHE_URL`. The server does not trust `X-Forwarded-For` or `X-Forwarded-Host`; Uvicorn proxy-header parsing is disabled. The request boundary accepts the exact Render-generated hostname and configured exact custom hosts, and accepts browser origins only from the explicit CORS allowlist. Authentication uses bearer tokens, not cookies.

## 4. Prepare Supabase Auth, Storage, and RLS

The repository contains migrations for account-scoped profiles/reports, durable jobs, operational functions, and request capacity. Do not apply migrations to the live database as part of this guide. Before the first deploy, verify in the Supabase dashboard that the existing Phase 4, Phase 7, and Phase 8 migrations are already applied. The Supabase app connector currently requires reauthentication, so live migration/RLS state has not been verified from this workspace.

Before enabling queued jobs, create this bucket in **Supabase → Storage → New bucket**:

- Name: `deptrust-job-inputs`
- Public: **off**
- Allowed MIME type: `application/json`
- Maximum file size: `16 MB`
- Do not add public or authenticated-user policies. The bucket defaults to deny; the backend uses its server-only secret key. Never send that key to Vercel or the client.

Creating the bucket changes live Supabase Storage metadata. It has not been done from this workspace. Review and approve that live change before following this step. The app stores payloads under `<auth-user-uuid>/<random-uuid>.json`, verifies a SHA-256 digest, applies one-hour expiry, and deletes objects after job completion/cancellation. Keep an eye on the 1 GB Free Storage quota and the existing database quota.

Google Auth dashboard checklist:

1. Keep the existing Google provider enabled and retain its Supabase callback URI (`https://<your-project>.supabase.co/auth/v1/callback`) in the Google OAuth client.
2. In **Supabase → Authentication → URL Configuration**, set the Site URL to the production Vercel origin.
3. Add the exact `https://<your-project>.vercel.app/auth/callback` URL to the allowed redirect URLs. Add an exact preview callback only if you deliberately permit Vercel previews; add the matching preview origin to Render's CORS list as well.
4. Do not use a wildcard redirect URL. The app builds its callback from `window.location.origin` and validates `next` as a same-origin path.

RLS verification before public use (read-only until explicitly approved):

- Check **Database → Tables → Policies** for `profiles`, `scan_reports`, `scan_jobs`, and `account_access`; confirm RLS is enabled.
- Confirm user-facing `SELECT`/`DELETE` rules bind `user_id` to `auth.uid()`, deny anonymous users, and respect disabled-account checks.
- Confirm job metadata writes and lease transitions use the existing server-side RPC with the server-only key; clients cannot write job payloads, reports, leases, or roles directly.
- Use two authorized test accounts. Create one scan as account A; account B must not list, fetch, export, delete, compare, retry, or explain A's report/job by ID. Confirm both accounts see only their own history/profile. Do not use real users' accounts as test fixtures.
- Confirm the private job-input bucket is not readable via unauthenticated or ordinary authenticated Storage requests.

## 5. Create the Vercel frontend

1. In Vercel choose **Add New → Project** and import `Palraj18/DepTrust-AI`.
2. Set **Root Directory** to `frontend`.
3. Framework: **Vite**; Install command: `npm ci`; Build command: `npm run build`; Output directory: `dist`.
4. Use `main` as the production branch. Leave `VITE_API_BASE_URL` unset. The browser uses same-origin `/api/...` requests; `frontend/vercel.json` proxies them to Render. Do not put the Supabase secret key in any Vercel variable. The public Supabase URL and publishable key are fetched at runtime from `/api/v1/operations/public-config`.
5. If the Vercel project gets a different `*.vercel.app` name, set the matching exact origin in Render's `DEPTRUST_CORS_ORIGINS`. Commit the updated value to `render.yaml` only if it is not sensitive. Update `frontend/vercel.json` when the Render service hostname differs from `deptrust-ai.onrender.com`.

Vercel environment variables: **none are required** for this same-origin setup. Do not set `VITE_API_BASE_URL` to localhost or to the Render URL. Vercel rewrites are documented at [Vercel rewrites](https://vercel.com/docs/routing/rewrites).

## 6. Test the deployment

After the approved Supabase bucket and variables are configured and you choose to deploy:

```powershell
$api = 'https://deptrust-ai.onrender.com'
$web = 'https://<your-project>.vercel.app'
Invoke-RestMethod "$api/api/v1/health"
Invoke-RestMethod "$web/api/v1/health"
Invoke-WebRequest -Method Options -Uri "$web/api/v1/health" -Headers @{
  Origin = $web
  'Access-Control-Request-Method' = 'GET'
}
```

Then use the hosted UI with authorized test accounts to verify:

1. Google sign-in and sign-out; the callback returns to the same Vercel origin.
2. A synchronous package/manifest scan, a project scan, scan history, report download, and owner isolation with two test accounts.
3. The ML status shows the active `synthetic-naming-v1`; run one naming inference and one SHAP explanation. Confirm v2 remains a candidate/fallback and its artifact hash checks pass.
4. Submit one background job, observe progress and completion, then restart the Render service and verify history remains. Test cancellation and retry separately. Queue state is in Supabase; temporary input objects expire after one hour.
5. Verify an unapproved Origin and unapproved Host receive 403, missing/invalid bearer tokens receive 401 on private routes, and repeated requests encounter the configured rate limits.
6. Observe Render memory in the dashboard during one package scan, one SHAP request, and one small project scan. Stop and investigate if memory approaches 512 MB or restarts/OOMs occur. Free CPU may time out project parsing; increasing deadlines cannot add CPU capacity.

Do not run the cross-account checklist against real user data. Use dedicated authorized test accounts and remove their test data only after review.

## 7. Backup, recovery, updates

- Supabase is the authoritative store for reports, history, profile data, and job metadata. Export/back up the database through the Supabase dashboard before any future migration. Supabase Free projects do not provide production-grade backup guarantees; retain an independent export.
- Job input files are temporary, private, and intentionally expire. They are not backups. If a restart interrupts an active job, the database lease/retry logic can reclaim it while its input remains available.
- Render's filesystem is disposable. Model files are re-created from the versioned artifacts in Git during each build; no user data is stored on Render disk.
- For an update after review, run tests and scans, then:

```powershell
git status --short
git diff --check
git add -A
git diff --cached --check
git diff --cached
git commit -m "Describe the deployment update"
git push origin main
```

Vercel builds the production frontend from the configured branch. Render automatic deploy is off: open the Render service and choose **Manual Deploy → Deploy latest commit** only when you want to release that commit. For rollback, select a prior successful Render deploy and redeploy it; Vercel can promote a prior deployment. Recheck authentication, CORS, health, and model status after each update.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Vercel `/api` returns 404/502 | Confirm the external rewrite destination in `frontend/vercel.json` is the exact Render service hostname. |
| Render returns 403 | Confirm the request Host is the generated Render hostname and the browser Origin exactly matches `DEPTRUST_CORS_ORIGINS`; remove trailing slashes and wildcard entries. |
| Google callback fails | Add the exact Vercel `/auth/callback` URL to Supabase redirect allowlist; keep Google's provider callback pointed at Supabase. |
| Render never becomes healthy | Check `DEPTRUST_SUPABASE_*`, ensure the private bucket exists, and verify the secret key can access it. Check startup logs without copying secrets. |
| Background jobs remain queued | Confirm Phase 8 migrations are applied, `DEPTRUST_INLINE_JOB_WORKER=true`, and no Redis broker URL is set. Check Render logs for worker iteration failures. |
| First page load is slow | Render Free sleeps after 15 minutes idle; allow about a minute for cold start. |
| Project scan times out or service restarts | The free instance has 0.1 CPU and 512 MB. Reduce workload size/concurrency or use a larger paid host; do not remove parser limits or disable safeguards. |
| Model unavailable | Check packaged artifact hashes and installed Python versions against the trusted manifests; review sanitized startup status. |

