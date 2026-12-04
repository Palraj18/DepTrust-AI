# Phase 6.1 handoff

Version 0.6.1 ?4 December 2026. Read [technical report](PHASE_6_1_ML_REPORT.md), [dataset audit](PHASE_6_1_DATASET_AUDIT.md), [comparison](PHASE_6_1_MODEL_COMPARISON.md) and [verification](PHASE_6_1_TESTING.md).

## State and lifecycle

Phase 6 remains active (`synthetic-naming-v1`). Phase 6.1's calibrated hybrid Linear SVM improves in-distribution held-out naming performance, but fails the frozen unseen-transformation promotion gate. It is available only through the authenticated research preview. This is a completed negative promotion decision, not a hidden deployment or permission blocker. Do not weaken the gate or choose another model using this already-revealed final set.

The baseline dataset/models remain under `datasets/phase6` and `models/phase6-naming-v1`. New datasets/models use separate `datasets/phase6_1` and `models/phase6_1-naming-v2`. Raw data/models are Git-ignored, while manifests, scores, hashes, scripts, license notices, figures and docs are reviewable source. No existing Git changes were reset or committed; the repository has no committed baseline. Compare changed_files.json with the pre-phase checkpoint.

## Exact startup (Windows PowerShell)

Preserve configured root `.env` and `frontend/.env.local`. Do not replace them with empty examples. Use this project's existing Python3.11 environment:

```powershell
.\.venv\Scripts\python.exe -m pip install --only-binary=:all: -r backend/requirements.lock.txt
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

In a separate terminal at repository root:

```powershell
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173`. Sign in for scans, history, inference and the research candidate preview. Configured Supabase project remains `kwkyzvpiuqieoyxiinxe`. Secret keys stay backend-only; no schema/RLS migration was needed for optional immutable report scan names. No public deployment was performed.

## Exact frozen training/reproduction

Restore ignored frozen data/model files from the credential-free checkpoint before running a fresh checkout. Source-controlled manifests contain provenance and exact split identities, but live registry acquisition can change eligibility over time.

```powershell
.\.venv\Scripts\python.exe -m backend.researchlab.phase6_1.prepare
.\.venv\Scripts\python.exe -m backend.researchlab.phase6_1.train
.\.venv\Scripts\python.exe -m backend.researchlab.phase6_1.explain
.\.venv\Scripts\python.exe -m backend.researchlab.phase6_1.figures
.\.venv\Scripts\python.exe -m backend.researchlab.phase6_1.diagnostics
```

Preparation reproduces the frozen dataset byte-for-byte. Training fits16 bounded configurations with 3-fold grouped CV, then training-only final models, OOF ensembles, separate calibration/threshold validation, and frozen final evaluation. Re-running an already-known final benchmark is reproduction, not new independent evidence. Metadata timestamps/timings/hashes can change; weights and probability reproducibility are checked. The original selected full-fit clone had maximum delta0. Original dual-solver CV warnings are retained; a separate primal convergence confirmation changes no frozen weights/thresholds or final selection.

For a **new temporal acquisition**, use explicitly:

```powershell
.\.venv\Scripts\python.exe -m backend.researchlab.phase6_1.prepare --acquire
```

This streams one bounded official PyPI name index, verifies selected project JSON and reads12 bounded npm metadata searches. It never downloads/installs scanned packages. Frozen Phase 6 families and anchors remain excluded; selected families are capped. A new snapshot requires new versioned evidence and must not be called identical reproduction. The large USENIX archive is not part of this workflow.

## Artifact and feature integrity

`models/phase6_1-naming-v2/model.joblib` contains the selected fitted pipeline plus frozen calibration. Eight separately fitted algorithm pipelines are also saved. `metadata.json` records33 numeric features,4,033 transformed dimensions, the fitted vocabulary-name checksum, exact library versions, threshold, training bounds and limitations; `background.json` holds32 training-only identities. `backend/app/ml/trusted_advanced.json` pins hashes of those exact inference bytes. Only locally generated reviewed artifacts are loaded; Joblib is unsafe for arbitrary external files. Every selected artifact is bounded to8MiB and verified before deserialization; the loaded feature schema and dependency versions must match.

`research/phase6_1` includes acquisition inventory, source/license review, frozen split/CV manifests, protocol/configuration, all tuning/comparison results, prediction ledger, calibration/threshold curves, ablations, ensemble/OOF provenance, learning/error analyses, group confidence intervals, actual SHAP arrays/summaries/plots, old-known-benchmark diagnostics, external CC0 pair observations, registry variant diagnostic and latency/reproduction records. SHAP numeric arrays and raw frozen rows are under ignored datasets. The external CC0 CSV/README/LICENSE/revision are included as a small source artifact; mixed-provenance pair scores are descriptive only.

## Activation and rollback

The API never accepts model paths, uploads or retraining requests. `active_model.json` selects one fixed trusted version. A missing/incompatible requested candidate falls back to v1 with a sanitized reason. Model files are immutable within a running service; restart after reviewed selection or artifact changes.

```powershell
# Explicit safe rollback to the preserved Phase 6 model
.\.venv\Scripts\python.exe -m backend.app.ml.lifecycle --activate synthetic-naming-v1
```

A future reviewed candidate may be activated only after research gates, trusted loading and regression checks:

```powershell
.\.venv\Scripts\python.exe -m backend.app.ml.lifecycle --activate synthetic-naming-v2 --regression-passed
```

**That second command currently rejects the candidate**, as intended, because the unseen-transformation gate fails. It does not change the active model. The regression flag attests a completed local validation run; it is not permission to bypass failed research gates. For a new experiment, create a new version/protocol rather than editing past results.

## Dependencies

Added justified CPU boosting comparisons: LightGBM4.7.0 and CatBoost1.2.10, using verified compatible Windows CPython3.11 wheels. CatBoost adds Graphviz0.21, Plotly7.2.0 and Six1.17.0 transitively. Existing sklearn1.9.1/XGBoost3.1.3/SHAP0.51.0 and scientific libraries remain pinned. No Optuna install: existing ParameterSampler and StratifiedGroupKFold perform the bounded search without redundant infrastructure. Full exact environment is requirements.lock.txt; ML direct pins are requirements-ml.txt. The original import-only narrow SHAP/Matplotlib warning filter remains; tests otherwise treat warnings as errors. Vite retains the existing lazy Three.js >500KB chunk warning.

## Exact verification commands

```powershell
.\.venv\Scripts\python.exe -m pytest -q --junitxml=docs/test-results/phase6-1-backend.xml
.\.venv\Scripts\python.exe -m pytest -m live backend/tests/test_live.py -q --junitxml=docs/test-results/phase6-1-public-live.xml
.\.venv\Scripts\python.exe -m ruff check backend
.\.venv\Scripts\python.exe -m compileall -q backend/app backend/researchlab/phase6_1
.\.venv\Scripts\python.exe -m pip check
cd frontend
npm run lint
npx vitest run --reporter=default --reporter=json --outputFile=../docs/test-results/phase6-1-frontend.json
npm run build
```

For actual two-account Auth/RLS/browser tests, start both servers and run serially:

```powershell
# root terminal
.\.venv\Scripts\python.exe -m backend.scripts.phase4_live --output docs/test-results/phase6-1-live.json
cd frontend
$env:DEPTRUST_LIVE_BROWSER='1'
$env:DEPTRUST_BROWSER_REPORT='../docs/test-results/phase6-1-browser.json'
$env:DEPTRUST_BROWSER_OUTPUT='./test-results/phase6-1-final'
npx playwright test
cd ..
.\.venv\Scripts\python.exe -m backend.scripts.phase4_live --cleanup
```

Only two generated reserved-domain accounts and cascading fixture reports are created/deleted. Never replace those with real user accounts. The password test updates its ignored fixture after changes so an interrupted run can recover. No credentials are written to public results. Confirmation/reset-email delivery is not tested by these administratively confirmed fixtures. Test details and screenshot paths are in PHASE_6_1_TESTING.md.

## Recovery checkpoints

- `.git/deptrust-checkpoints/before-phase6-1.zip`: complete pre-change source and frozen Phase 6 data/models.
- `.git/deptrust-checkpoints/phase6-1-progress.zip`: interim implementation with both model generations and frozen data.
- `.git/deptrust-checkpoints/phase6-1-completed.zip`: final tested source/docs/data/models, CRC/hash verified. Integrity record: docs/test-results/phase6-1-checkpoint.json.

Checkpoints exclude environment files, private test credentials, virtual environments, node_modules and logs. Restore into a **separate directory first**, inspect and compare, then preserve your current configured environment files separately. No destructive reset is needed.

## Next work

Seek independently adjudicated real naming-confusion labels and matched negatives; design a fresh prospective/temporal holdout, stress unseen transformation families, and evaluate calibration stability. Keep the current failed promotion visible. Use explicit primal solver/convergence diagnostics in a newly versioned protocol rather than silently rewriting these original CV figures. SMTP delivery, deployment hardening and distributed rate limits remain separate production tasks.
