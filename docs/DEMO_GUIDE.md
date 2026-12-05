# DepTrust AI presentation guide

Presentation: **12 December 2026**. Phase 12 verifies the completed application; research-paper preparation remains Semester 4 work. All examples are static inputs: never install or execute the deliberately outdated packages.

## Google authentication (Phase 12.1)

Both http://localhost:5173/auth/login and http://localhost:5173/auth/register offer **Continue with Google**. This uses the existing hosted Supabase project and the same session, logout, private-history and ownership rules as email login. The first Google login can create a Supabase account; later Google logins use its validated identity. Supabase handles supported identity linking; DepTrust never merges accounts or transfers reports by email address.

The user reports successful manual Google authentication, but this handoff does not record the account type, entry page, or post-login steps. Treat this as a user report of successful authentication only: **first-time Google registration, returning-user login, dashboard/session persistence and logout were not separately documented**. For presentation rehearsal, use the normal laptop browser:

1. Open http://localhost:5173/auth/login and click **Continue with Google**.
2. Choose a Google account and complete any Google consent or verification prompts yourself.
3. Confirm you return to Overview at `/dashboard`. Refresh and confirm the account remains signed in. Open Scan History and check that it belongs to the expected account.
4. Use **My account → Sign out**, then open `/history` and confirm it redirects to login.
5. Open `/auth/register`, use **Continue with Google** with the same Google account, and confirm you return to the same account and its history. If testing a genuinely first-time account, use a separate account you control; existing users need not be deleted.
6. To test cancellation, begin Google login and cancel/deny if Google offers that action; the callback shows a safe error with a return-to-sign-in link. Using browser Back from the chooser restores the button so you can retry or use email.

Do not send passwords, tokens, callback codes or the full OAuth URL to the agent. Report only whether these steps worked, or the visible error text. Automated checks stop at the Google handoff; successful manual authentication was reported by the user, but the account type and subsequent steps were not recorded. See [Phase 12.1 verification status](PHASE_12_1_REPORT.md) for the distinction between reported authentication and unverified flows. Use an account you have personally verified for the timed demonstration; do not promise first-time registration or automatic linking has been separately tested.

Required configuration stays in the dashboards: Google Cloud project `deptrust-ai`, Web client **DepTrust AI Web Client**, JavaScript origin `http://localhost:5173`, and Google **Authorized redirect URI** `https://kwkyzvpiuqieoyxiinxe.supabase.co/auth/v1/callback`. Supabase then returns to the existing app callback `http://localhost:5173/auth/callback`. These are two different callback destinations. Keep the Google Client Secret only in Supabase; no Google secret belongs in `.env.local` or the frontend.

If Google reports `redirect_uri_mismatch`, check the Google redirect URI above. If the consent app is in Testing, the chosen account may need to be an allowed test user. Do not change nonce, JWT or RLS checks to get around an error. Use email login as the presentation fallback. Google login needs network access to Google and Supabase; a completed handoff alone does not prove code exchange or account linking worked.

## Start the configured laptop

Open Docker Desktop and a PowerShell terminal in the existing checkout:

```powershell
Set-Location 'C:\Users\Gautam\OneDrive\Desktop\MCA Practicals\Mini Project\DepTrust-AI'
docker compose --env-file infra/.env up -d
docker compose --env-file infra/.env ps
Invoke-RestMethod http://127.0.0.1:8000/api/v1/ready
```

Expect seven healthy containers and `ready`, `database`, `model`, `worker`, `cache`, and `broker` true. Existing images are sufficient. Preserve the configured root `.env`, `frontend/.env.local`, `infra/.env`, and external secret directory. Do not replace them with examples. Do not start the native launcher at the same time.

| Service | Address / purpose |
| --- | --- |
| Frontend | http://localhost:5173 |
| Backend | http://127.0.0.1:8000/docs |
| Readiness | http://127.0.0.1:8000/api/v1/ready |
| Worker | Celery worker, internal; executes scan and explanation jobs |
| Redis cache | Internal; evidence/model cache |
| Redis broker | Internal; Celery delivery |
| Prometheus | http://127.0.0.1:9090 |
| Grafana | http://127.0.0.1:13000 |

Monitoring username: `deptrust`. Read the corresponding password locally from the directory referenced by `DEPTRUST_INFRA_SECRET_DIR` in `infra/.env`. Never show credentials in slides or terminal output. Existing Grafana dashboards cover application health, workers, cache/services, machine learning, and infrastructure.

```powershell
# Stop and preserve all volumes and data:
docker compose --env-file infra/.env stop
# Restart the already configured stack:
docker compose --env-file infra/.env restart
# Start again after stopping:
docker compose --env-file infra/.env up -d
# Inspect a specific service:
docker compose --env-file infra/.env logs --tail 60 backend worker
```

Never use `down -v`, volume prune, database reset, or global Docker cleanup. The Supabase database is hosted externally; stopping Docker does not remove saved reports. For an actual frontend change only:

```powershell
docker compose --env-file infra/.env up -d --no-deps --build frontend
```

## Rehearsed 8-minute sequence

1. **0:00–0:45:** Show the motherboard landing page, sign in with your confirmed account, and explain the problem: package existence, exact-version advisories, and explicitly experimental name-pattern analysis.
2. **0:45–2:15:** Open New Scan, Enter Package Names, **Load Demo Example**. Explain the editable inputs, then **Scan Packages** using Hybrid AI Analysis. Show `lodash@4.17.20` and `requests==2.19.1` with matched advisories; open package details for sources and recommendations. Contrast a range and a missing name.
3. **2:15–3:45:** Open Lockfile in the lower project scanner. **Load Demo package-lock.json**, then **Scan project**. Show the project root, direct lodash and scoped `@types/is-number`, and the evidenced transitive `is-number@7.0.0` edge. Hover, select a node, zoom/pan, and filter direct/transitive dependencies. Open Recommendations & Conflicts and the inventory table. Export CycloneDX.
4. **3:45–5:15:** Enable background processing on New Scan. Submit a small exact-version scan, use **Track progress** in Overview, and wait for the actual completed state. Open the completed report. Queue a SHAP explanation for a compatible active-model result. Use **Full Studio** to open the dedicated explanation page.
5. **5:15–6:15:** Explain the SHAP baseline, signed contributions, final probability, and decision boundaries. A naming score is experimental and is not malware probability. No animated percentage is used as a substitute for real job progress.
6. **6:15–7:15:** Open History, search `lodash`, apply a category filter, and reopen the original saved evidence. Download JSON/CSV from results or Reports. Explain that refreshing a saved report preserves its original evidence timestamps.
7. **7:15–8:00:** Open Research Observatory. Show recorded model metrics, the active Random Forest versus research previews, and the visible limitations. Finish with static-analysis scope and network dependencies.

Keep GitHub and a large multi-file scan as optional demonstrations. Their external requests can take longer. A small three-package background scan is more predictable than a large repository scan; completion can still be partial if an upstream fails.

## Working input for every scan mode

Load actions fill inputs and do **not** submit. Custom edits trigger **Replace with Demo / Keep My Edits**. Review the fixture, then press its scan button. Use the default Hybrid AI Analysis unless comparing strategies.

| Mode | Built-in action and representative input |
| --- | --- |
| Manual Package Scan | Enter Package Names → Load Demo Example: lodash `4.17.20`, requests `==2.19.1`, scoped npm package, ranges, and a missing-name candidate |
| package.json | Paste package.json → Load Demo package.json: pinned lodash, peer range for react, and an unfollowed local reference |
| requirements.txt | Paste requirements.txt → Load Demo requirements.txt: requests `==2.19.1`, numpy range, and unfollowed `-r` include |
| Manifest Upload | Upload a File → Load Demo package.json or Load Demo requirements.txt → Upload & Scan File |
| Python Source | Source Code → language Python → Load source example: `import requests`, `from PIL import Image`; standard-library/local imports are distinguished |
| JavaScript Source | Source Code → JavaScript → Load source example: axios/react and an explicit local alias |
| TypeScript Source | Source Code → TypeScript → Load source example: axios/zod and an explicit local alias |
| TOML / pyproject.toml | TOML / Pipfile → pyproject.toml → Load Demo pyproject.toml |
| Pipfile | TOML / Pipfile → Pipfile → Load Demo Pipfile |
| Lockfiles | Lockfile → choose package-lock.json, pnpm-lock.yaml, or Pipfile.lock → matching Load Demo action; all three fixtures verified |
| Multi-File Scan | Multi-File → Load Multi-File Demo: six source/manifest/lockfile files |
| ZIP Archive Scan | ZIP Archive → Load Demo ZIP; Download Demo ZIP produces the same six-file static bundle |
| Public GitHub Repository | GitHub Repo → Load Demo Repository: `https://github.com/pypa/sampleproject`, ref `main`; snapshot pins the fetched commit |

Only parser-supported subsets of lockfile formats are supported. See [supported formats](PHASE_7_SUPPORTED_FORMATS.md). Transitive edges come from lockfile evidence, not an installed tree or registry name similarity. Source-only imports do not establish installed versions.

## Expected findings and honest interpretation

| Input / condition | What to show |
| --- | --- |
| npm lodash `4.17.20`; PyPI requests `==2.19.1` | Confirmed Security Issues when OSV is available; advisory IDs, source links, and fixed-version boundaries |
| `@types/is-number@3.0.0` | Public registry presence and no matched advisories in this verification; this is not a safety guarantee |
| `react@^18.0.0`, `numpy>=1.26`, unversioned `requests` | Exact version unknown; incomplete vulnerability assessment; supply an exact pin or supported lockfile |
| `react@999999.0.0` | Package exists, requested exact version missing; do not guess an installed version |
| `ai-fast-utils@1.0.0` or a fresh `deptrust-missing-<random>` name | Not Found only when the public registry actually returns absence; registry availability and future registrations can change this |
| Registry timeout or unavailable OSV | Needs Review / partial evidence, not a fabricated success or public absence |
| Hybrid naming output | Experimental synthetic naming-pattern score; threshold `0.5`, abstention band approximately `0.4–0.6`, inclusive comparison in code; out-of-training-range features also cause abstention |

Security Verification uses registry + OSV without ML. Registry Verification checks registry evidence without advisories. Hybrid adds the separately scoped model; it does not overwrite registry/OSV truth. Active SHAP operates in **synthetic-positive probability** space: baseline plus all signed contributions equals output within numerical tolerance. Research previews may use another labelled output space.

The active synthetic experiment's recorded held-out balanced accuracy is about 58.2%; it is not validated real-world hallucination, malware, or package-safety accuracy. Later research models have separate datasets and limitations and were not promoted into scanning.

## Before presentation and fallback

- Sign in beforehand with your own confirmed account. Disposable Phase 12 test accounts are removed after verification and are not presentation accounts.
- Run the manual and lockfile examples once in your account. Keep those genuine reports in History and download their JSON/CSV/SBOM. Note their timestamps and scan names.
- If npm/PyPI/OSV/GitHub is unavailable, reopen those **previously saved genuine reports** and explain their original timestamp. A saved report is not a new successful scan. Keep exported files and screenshots available locally too.
- History still requires Supabase connectivity. If Supabase or login is unavailable, present the downloaded genuine exports and recorded screenshots directly; there is no claim of offline authenticated operation or report import.
- Email confirmation/recovery depends on Supabase email policy, recipient restrictions, rate limits and SMTP configuration. Mailbox delivery and clicking a recovery email were not verified. Do not make registration/recovery delivery part of the timed presentation.

If the UI looks stale, hard-refresh the browser. Check container health and logs before rebuilding. If ports 5173/8000 are occupied, identify the process; preserve unrelated projects. Do not change callback ports immediately before the presentation. For jobs that stop progressing, check readiness and worker logs, keep the actual job ID, and use retry only when the application offers it. Cancel is cooperative; a fast job may complete before a cancellation arrives. Preserve visible diagnostics for any failed external check.
