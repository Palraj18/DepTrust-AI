# Phase 9 handoff

Phase 9 feasible deliverables are complete. **Do not activate the research model or begin Phase 10 automatically.** Active scan RF: `synthetic-naming-v1`; new research artifact: `models/phase9-reported-v1/`, selected calibrated Logistic Regression, different target. PyPI BA 0.4942 and absent cross-source validation block scan integration.

Read `PHASE_9_REPORT.md`, `PHASE_9_DATASETS.md`, `PHASE_9_LITERATURE.md`, then `research/phase9/protocol.json`. Initial checkpoint `afb0d0e` and the original `5e396cf` are preserved. The final archive integrity record identifies the final commit and SHA-256.

## Reproduction

Use the existing `.venv` and locked dependencies. No packages from datasets may be installed or executed. Limit threads to one (`OMP_NUM_THREADS`, `OPENBLAS_NUM_THREADS`, `MKL_NUM_THREADS`). Docker is not required for offline research. All model loading below concerns locally generated artifacts after checksum verification, never third-party pickles.

In a fresh separate workspace, acquisition and preprocessing are:

```powershell
.venv/Scripts/python.exe -m backend.researchlab.phase9.acquire
.venv/Scripts/python.exe -m backend.researchlab.phase9.prepare
```

Acquisition uses pinned revisions in `discovery/*.json`, bounded text requests and strict HTTP-206 ZIP access; a server ignoring ranges is rejected before its body is consumed. Only approximately 7.2 MB of new source-cohort CSV data plus small observational text is needed, not the 9.9 GB archive. Licenses and checksums remain adjacent to the evidence.

For an entirely fresh experiment directory with **no existing Phase 9 models**, this entry point regenerates conservative groups, fits nine bounded configurations, calibrates/selects on separate groups, writes test results, SHAP and an exploratory temporal sensitivity fit:

```powershell
.venv/Scripts/python.exe -m backend.researchlab.phase9.reported
```

It intentionally refuses to overwrite completed artifacts. The intermediate JSON/CV manifests permit diagnosis after interruption. The completed artifacts are canonical-module serializable and included in recovery. Do not rerun fitting merely because VS Code or Docker restarts.

Reuse completed fits and recorded predictions with:

```powershell
.venv/Scripts/python.exe -m backend.researchlab.phase9.diagnostics
.venv/Scripts/python.exe -m backend.researchlab.phase9.publish
```

The first command recomputes timings/cluster intervals and plots without training; timings vary naturally. The second updates the small public summary and new-artifact inventory. Any deliberately regenerated artifacts require a new checkpoint; existing verified archives are never overwritten. The naming-only historical trainer `phase9.train` rejects the unadjudicated positive-only external cohort by design; the separately scoped reported-package experiment is not blocked by that gate.

`phase9.evaluate` reproduces the existing naming benchmark and genuine stable-RF SHAP. `--live-registry` intentionally creates a new temporal observation, not byte-identical historical data. Preserve the completed observation JSON before a new study. Never compare this cohort's scores as if it were binary malware truth.

## Tests and application

Backend: `pytest backend/tests/test_phase9.py backend/tests/test_ml.py -q` (existing environment). Frontend scoped checks: `vitest run src/tests/phase9.test.jsx src/tests/research.test.jsx src/tests/ml.test.jsx --maxWorkers=1`. No full infrastructure suites are required for unchanged services.

`frontend/e2e/phase9.spec.js` is explicitly gated by `DEPTRUST_PHASE9_BROWSER=1` and reserved live fixture credentials. Those fixtures have been removed. Do not recreate accounts unless a future affected browser check needs them; never use an existing user's credentials or delete their data. The final live verification already passed, so no routine replay is needed.

The public research endpoint reads only a fixed capped summary path. In containers, `infra/backend.Dockerfile` copies that summary; new training data/models remain outside scan-time inference. The local frontend is http://localhost:5173/research after sign-in. No infrastructure settings or credentials were changed.

## Next research, not automatic work

Acquire independently adjudicated, time-stamped generation and package-version cohorts with negative labels. Pre-register ecosystem-stratified and cross-source evaluation, retain maintainer/family/campaign groups and collect new time-held-out data before selecting models. Investigate PyPI misses and the rejected new-RF explanation. Keep target-compatible feature contracts: publication-time features cannot silently become current live metadata. Human explanation evaluation and promotion require separate evidence.

Recovery: `.git/deptrust-checkpoints/phase9-completed.zip`; verify against `phase9-completed.integrity.json` and internal `CHECKPOINT-MANIFEST.json` before restoring to a new directory. The archive includes new CSVs and model binaries, with known secrets and fixture credentials excluded. Models depend on the recorded package versions in their metadata. Existing Phase 8.1 recovery archives remain intact.
