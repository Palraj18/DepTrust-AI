# Phase 6.1 post-shutdown verification

**Phase 6.1 fully completed ? YES.** Verified4 December2026 after the reported battery shutdown. Phase7 was not started.

- Backend/frontend versions remain0.6.1. Git status remains the pre-existing untracked/uncommitted project tree; no reset, staging or commit was performed.
- The original completed checkpoint exists: `.git/deptrust-checkpoints/phase6-1-completed.zip`,451 files,16,619,338 bytes. SHA256 `77d576c49fc8186ead89e166f3643ec877287cd2520f2c66f6c2b7859d788790` and ZIP CRC checks pass. Every archived file matches its current disk counterpart byte-for-byte, both before and after verification.
- Source, both frozen datasets (1,110 and6,597 rows), baseline/candidate model artifacts, JSON manifests, finite numerical SHAP arrays, all5 Phase6.1 technical documents, figures/screenshots and original test reports are intact. Genuine inference/SHAP checks pass for active Random Forest and preview Linear SVM. No empty/partial model/data files, Git index lock, interrupted research/training process or unfinished write was found.
- Backend and frontend were restarted using the existing virtual environment/node_modules. Public health/version/model readiness checks pass. `pip check` reports no broken requirements. No retraining or package reinstallation was performed.
- The existing real Supabase verification passed10 outcome groups, including login, allfour scanning modes, private persistence/history, cross-user ownership denial, exports, RLS-backed access and restore after backend restart.
- Four focused browser scenarios are verified: candidate complete-function SHAP/research sections, named private scan/history, active-model inference/stored package SHAP, and full login/scan/export/history/profile/logout. The initial browser run passed3 and returned401 for one immediate post-login inference request. That same stored-ML scenario passed on an isolated rerun; a separate fresh-token inference check also returned200. No auth setting or code was weakened to obtain a pass. This transient observation is retained rather than represented as a single four-pass run.
- Smoke tests use generated reserved-domain accounts only. Both accounts and cascading fixture reports were deleted; a remote check confirms zero remain. Original screenshots were retained; any newly generated differing screenshot was saved separately with shutdown-smoke prefix.

## Active model and remaining limits

The active scan model is **synthetic-naming-v1 /Random Forest**. The intact Phase6.1 calibrated Linear SVM remains an authenticated research preview; its failed unseen-transformation gate remains intentionally enforced. Historical-label limitations, experimental naming scope and untested SMTP email delivery remain as previously documented. These are existing research/operational limits, not missing shutdown recovery work.

No corruption or lost work required restoration. Git files remain uncommitted/untracked as before; the verified recovery archive is preserved unchanged. No Phase7 implementation was begun.

## Evidence

- [File/archive/data integrity](test-results/phase6-1-shutdown-integrity.json)
- [Live Auth/RLS/four-mode integration](test-results/phase6-1-shutdown-live.json)
- [Browser initial smoke run,3 passed/1 failed](test-results/phase6-1-shutdown-browser.json)
- [Stored-ML isolated retest,1 passed](test-results/phase6-1-shutdown-ml-retest.json)
- [Original completion/testing report](PHASE_6_1_TESTING.md)
- [Original reproduction/recovery handoff](PHASE_6_1_HANDOFF.md)

Services are available at http://localhost:5173 (frontend) and http://127.0.0.1:8000 (backend).
