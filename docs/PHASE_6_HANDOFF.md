# Phase 6 handoff and reproduction

Version0.6.0 ? 4 December 2026. Read [technical results](PHASE_6_ML_REPORT.md), [model card](PHASE_6_MODEL_CARD.md), [features](PHASE_6_FEATURES.md) and [test record](PHASE_6_TESTING.md).

## Current state

Actual synthetic naming data, five trained models, selected Random Forest, real SHAP, API, hybrid persistence/exports and frontend are implemented. The historical hallucination task remains unsupported. The synthetic experiment is deliberately limited and its modest held-out result does not authorize automatic security decisions. Phase4 Auth/RLS/private history/four modes and Phase4.1 responsive behavior are preserved. No deployment, paid service, college paper/PPT or 9.9GB archive download occurred.

The complete source tree is untracked in the existing Git repository; no reset, cleanup or commit was performed. Local checkpoints are credential-free zip files under `.git/deptrust-checkpoints/`. `before-phase6.zip` preserves the earlier source. `phase6-completed.zip` includes current eligible source/docs plus frozen Phase6 data and local model files; restore into a **separate directory first** and compare before replacing working files. It intentionally excludes environment files, private fixture accounts, logs, node_modules and the virtual environment. Keep configured `.env` and `frontend/.env.local` separate and private.

## Exact application commands (Windows PowerShell)

Use the existing project-root Python3.11 environment. Do not replace configured environment files. For a fresh environment only, create `.venv` with Python3.11 and install the frozen full environment:

```powershell
.\.venv\Scripts\python.exe -m pip install --only-binary=:all: -r backend/requirements.lock.txt
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

In another root terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173`. User sign-in is required for scans, inference and private reports. The configured Supabase project is `kwkyzvpiuqieoyxiinxe`. Root `.env` has backend-only secret/publishable keys; frontend gets only its publishable key. Existing migrations and owner policies remain unchanged. See [Supabase setup](SUPABASE_SETUP.md).

## Exact frozen experiment reproduction

Restore `datasets/phase6/verified_references.json` from the local checkpoint to preserve the original eligibility snapshot; its source digest is recorded in source_inventory.json. The prepared dataset and trained artifacts are intentionally ignored by Git. The checkpoint contains them for local recovery; source-controlled split_manifest.json, metadata, hashes, metrics and prediction ledgers remain reviewable.

```powershell
.\.venv\Scripts\python.exe -m backend.researchlab.phase6.prepare
.\.venv\Scripts\python.exe -m backend.researchlab.phase6.train
.\.venv\Scripts\python.exe -m backend.researchlab.phase6.figures
```

Preparation against frozen registry references reproduced exact bytes/hash. Training uses fixed grouped splits, seeds and train-only preprocessing/background. All10 configurations and thresholds are selected on validation. Retraining refreshes timings/trained_at and the locally generated source trust manifest; those metadata hashes will change even with identical predictions. Stop/restart the API after trusted retraining to load the new immutable artifacts. Review source and hashes before accepting any artifact generated elsewhere. Refit prediction delta was0.

For a **new temporal snapshot**, explicitly reacquire first:

```powershell
.\.venv\Scripts\python.exe -m backend.researchlab.phase6.prepare --acquire
```

This performs bounded npm/PyPI metadata checks, without package downloads/installations; current network/registry outcomes may differ. Do not call that a byte-identical reproduction of the frozen run. Existing Phase5 source observations under research/results are inputs to the curated acquisition. Never download the large USENIX archive for this workflow.

## Artifact locations

- `models/phase6-naming-v1/model.joblib`: actual selected fitted forest.
- `background.npz`, `metadata.json`: training-only SHAP background and complete ordered features, bounds, versions, target, threshold, limitations and hashes.
- `candidates/{extra-trees,logistic-regression,random-forest,support-vector-machine,xgboost}.joblib`: actual validation-best fitted pipelines. The API never accepts arbitrary candidate selection or paths.
- `backend/app/ml/trusted_artifacts.json`: source trust allowlist for selected inference files; every byte checked before joblib loading.
- `research/phase6/artifact_inventory.json`: all local model file hashes/sizes.
- `research/phase6/`: source inventory, audit, split manifest, model metadata, full tuning/evaluation, test probabilities, CSV comparison, real SHAP global/local values, runtime measurements, reproduction record, PNG/SVG figures.
- `datasets/phase6/`: frozen verified references, prepared rows and numerical SHAP arrays (ignored).

## Dependencies and compatibility

Python3.11-compatible wheels were verified before installation. New direct packages are scikit-learn1.9.1, XGBoost3.1.3, Pandas3.1.2, SciPy1.17.1, Joblib1.6.0, SHAP0.51.0, RapidFuzz3.14.7, Seaborn0.13.2 and Ruff0.17.6; existing NumPy2.4.6 and Matplotlib3.11.2 remain. The full lock also pins transitive dependencies (Numba/llvmlite, cloudpickle, slicer, narwhals, threadpoolctl, tqdm). Newer XGBoost/SHAP/SciPy versions requiring Python3.12 were not selected. `requirements-ml.txt` pins core ML; `requirements-research.txt` adds plotting; the full lock is the tested application environment.

SVC's probability=True is deprecated in sklearn1.9, still functional in the pinned environment; migrate to a training-only CalibratedClassifierCV design before sklearn1.11 and revalidate as a new experiment. SHAP0.51 imports deprecated Matplotlib colormap calls under Matplotlib3.11. A narrowly scoped filter covers only that PendingDeprecationWarning during SHAP import; warnings remain errors in pytest. The existing lazy Three.js bundle still produces Vite's >500kB chunk warning; build succeeds. No compatibility issue is silently treated as an available model.

## Exact verification commands

```powershell
.\.venv\Scripts\python.exe -m pytest --junitxml=docs/test-results/phase6-backend.xml
.\.venv\Scripts\python.exe -m pytest -m live backend/tests/test_live.py -q --junitxml=docs/test-results/phase6-public-live.xml
.\.venv\Scripts\python.exe -m ruff check backend
.\.venv\Scripts\python.exe -m compileall -q backend/app backend/researchlab/phase6
.\.venv\Scripts\python.exe -m pip check
cd frontend
npm run lint
npx vitest run --reporter=default --reporter=json --outputFile=../docs/test-results/phase6-frontend.json
npm run build
```

For isolated live Auth/RLS/browser verification, ensure both servers are running. These commands create only two reserved-domain fixture accounts in the configured project, record no credentials in results, and remove those fixture accounts afterward:

```powershell
# repository root
.\.venv\Scripts\python.exe -m backend.scripts.phase4_live --output docs/test-results/phase6-live.json
cd frontend
$env:DEPTRUST_LIVE_BROWSER='1'
$env:DEPTRUST_BROWSER_REPORT='../docs/test-results/phase6-browser-regression.json'
$env:DEPTRUST_BROWSER_OUTPUT='./test-results/phase6-regression'
npx playwright test
cd ..
.\.venv\Scripts\python.exe -m backend.scripts.phase4_live --cleanup
```

Run browser suites serially against the fixture accounts, since history/password tests mutate only those accounts. Playwright Edge must be installed; missing accounts intentionally skip live tests and do not establish a live pass. Confirmation/reset-email delivery is outside these administratively confirmed fixture checks. Final execution details and screenshot links are in the test record.

## Recommended next work

Acquire independently adjudicated and licensed real naming-confusion labels with matched negatives, use a fresh pre-registered external/temporal holdout, study attribution stability and independent probability calibration, and migrate deprecated SVC handling before upgrading. Do not tune against the frozen Phase6 test, elevate this output above confirmed evidence, or treat registered packages as safe. Production hosting, SMTP delivery, multi-worker limits and operational hardening require separate work.
