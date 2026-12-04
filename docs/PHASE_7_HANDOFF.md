# Phase 7 handoff and recovery

Version 0.7.0, 4 December 2026. Read the [completion report](PHASE_7_REPORT.md), [architecture](PHASE_7_SCANNING_ARCHITECTURE.md), [format matrix](PHASE_7_SUPPORTED_FORMATS.md), [security](PHASE_7_SECURITY_TESTING.md) and [verification](PHASE_7_TESTING.md).

## Current state

The active model remains `synthetic-naming-v1` Random Forest; `synthetic-naming-v2` calibrated Linear SVM is an authenticated research preview. No training/promotion occurred. Existing model/data integrity is recorded in `research/phase7/preserved-artifacts.json`. Raw datasets/models remain ignored by Git and are explicitly included in recovery from the pre-Phase-7 frozen snapshot. No 9.9 GB corpus is needed.

Supabase project is exclusively `kwkyzvpiuqieoyxiinxe`. Preserve configured root `.env` and `frontend/.env.local`. Modern backend secret stays backend-only; the frontend receives only its publishable key. Phase 7's safe migration is already applied and recorded; do not reset the database or reapply it blindly. Owner history is remote and is not embedded as a private database backup in the ZIP.

## Start the existing application

From repository root in Windows PowerShell:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

In a separate terminal:

```powershell
cd frontend
npm run dev
```

Open `http://localhost:5173`. Health: `http://127.0.0.1:8000/api/v1/health`; API docs: `/docs`. Sign in for scans/private history/inference. The existing Python 3.11 `.venv` and frontend dependencies are installed. Do not reinstall or retrain merely to restart after a shutdown. For a genuinely new environment, restore the archive's frozen artifacts, preserve/configure environment files, install the pinned `backend/requirements.lock.txt` and run `npm ci` in frontend.

## Reproduce advanced verification

The existing test-account helper only creates/deletes two reserved-domain fixture accounts; do not use production-user credentials for automation:

```powershell
.\.venv\Scripts\python.exe -m backend.scripts.phase4_live --output docs/test-results/phase7-live-rerun.json
.\.venv\Scripts\python.exe -m backend.scripts.phase7_verify
.\.venv\Scripts\python.exe -m backend.scripts.phase7_benchmark
cd frontend
$env:DEPTRUST_LIVE_BROWSER='1'
$env:DEPTRUST_BROWSER_REPORT='../docs/test-results/phase7-browser-rerun.json'
$env:DEPTRUST_BROWSER_OUTPUT='./test-results/phase7-rerun'
$env:DEPTRUST_SCREENSHOT_PREFIX='phase7-rerun-'
npx playwright test
cd ..
.\.venv\Scripts\python.exe -m backend.scripts.phase4_live --cleanup
```

The project ZIP fixture is a tiny local example, not a corpus. If absent after a fresh checkout, create `research/phase7/browser-project.zip` containing `app.js` (`import x from "react";`) and an optional ignored `.env` test file before running the multipart browser case. Its creation does not require executing or installing scanned code. Results under `research/phase7` are frozen observations; rerunning live checks can change them. Preserve originals if comparing times.

## Recovery checkpoints

- `.git/deptrust-checkpoints/phase6-1-completed.zip`: original prior-phase recovery, preserved.
- `.git/deptrust-checkpoints/before-phase7.zip`: verified Phase 7 starting source plus frozen models/data.
- Local Git starting commit `aa75d34`, implementation milestone `856c1ec`, and the final Phase 7 completion commit. No remote push.
- `.git/deptrust-checkpoints/phase7-completed.zip`: final source, documentation, results/screenshots and unchanged frozen model/data files.
- `.git/deptrust-checkpoints/phase7-completed.integrity.json`: actual final commit, archive SHA256/size, CRC and per-file verification result. The ZIP also includes `CHECKPOINT-MANIFEST.json` with file hashes.

The checkpoint helper `python -m backend.scripts.phase7_checkpoint` requires a clean reviewed commit and refuses to overwrite the completed archive. It verifies frozen artifact bytes, excludes environment files/dependencies/fixture credentials and verifies ZIP CRC plus every member SHA256. It never restores, deletes, pushes or retrains anything.

To recover, first verify the archive and inspect the manifest. Extract into a separate local folder; compare changes before copying over any working files. Preserve configured environment files separately because they are intentionally excluded. The archive does not include `.git`, dependencies or remote private user history; restore ignored model/dataset paths exactly, reinstall pinned dependencies only if missing, and start with the commands above. Confirm version/model status and run essential tests. Do not roll back a live database automatically with source recovery.

## Remaining limits and next steps

Processing is synchronous with bounded project slots; cancellation/durable background jobs are deferred. Public GitHub quota, transient upstream failures and bounded coverage remain explicit. Format support is a subset, not a complete universal resolver. Supabase's pre-existing leaked-password protection warning and untested real email delivery remain documented. Production deployment, independent penetration testing and general-scale throughput testing are outside this phase. Continue with durable job orchestration and more official lockfile/environment fixtures before increasing scan limits; keep the current model gate intact.
