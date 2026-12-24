# Research reproducibility and model status

This document describes what is active, what can be reproduced from the public checkout, and what inputs remain unavailable. It does not make a new research claim or replace the versioned evaluation records.

## Model lifecycle

| Model | Status | Target | Reported evaluation |
| --- | --- | --- | --- |
| `synthetic-naming-v1` | **Active scan-time model.** Random Forest, 19 numeric features, threshold 0.5, interventional Tree SHAP. | Generator-created naming variant vs. unaltered registry-listed reference. | 58.16% balanced accuracy on the frozen 147-row held-out test; full metrics and methodology are in the [Phase 6 report](PHASE_6_ML_REPORT.md). |
| `synthetic-naming-v2` | **Experimental candidate; not promoted.** Calibrated hybrid Linear SVM, threshold 0.72, interventional Linear SHAP in calibrated log-odds space. | Same synthetic task, with expanded feature representation. | 67.78% balanced accuracy on its in-distribution holdout and 47.33% on the unseen-transformation challenge. The latter fails the predeclared promotion gate; Phase 6 remains active. See the [Phase 6.1 report](PHASE_6_1_ML_REPORT.md). |

These are generator-label results, not accuracy on real AI hallucinations, malicious packages, malware, or package safety. Do not compare the model scores as if they were independent tests of the same cohort: Phase 6 and 6.1 use separate experiments and splits. The reports disclose selection, uncertainty, feature leakage checks, SHAP additivity, baselines, and limits.

At runtime, the API reports model availability through its ML status endpoints. If trusted model files are missing, have incompatible versions, or fail their hash/schema checks, naming inference and SHAP report an unavailable state; the deterministic registry/advisory evidence path remains separate. Only reviewed, hash-verified artifacts should be loaded. Do not load arbitrary Joblib files: deserialization of an untrusted pickle-based artifact can execute code.

## Data sources, permissions, and limits

- Phase 6 selected package-name facts from the Trend Micro slopsquatting dataset, whose included source notice is MIT, and a curated npm list. The original deterministic generator created the positive class. The frozen experiment contains 1,110 samples from 370 parents and 309 families.
- Phase 6.1 expands the synthetic task to 6,597 rows from 2,199 parents and 1,842 families. Its separate unseen-transformation challenge is not a safety-labelled set.
- The Phase 6.1 external pair snapshot is documented as CC0-1.0 and used for descriptive diagnostics, not as malware ground truth.
- Other audited research sources have differing or unclear terms, including attribution requirements, non-commercial/share-alike terms, and cases where redistribution permission was not established. Public availability is not a license. Consult the [source audit](RESEARCH_SOURCE_AUDIT.md), [dataset audit](PHASE_6_1_DATASET_AUDIT.md), and [licensing review](LICENSING.md) before reusing or redistributing any dataset.
- Registry observations are time-dependent and can change. They establish neither historical AI authorship nor malicious intent. A registry-listed package is not necessarily benign.

The raw frozen Phase 6/6.1 preparation inputs and working datasets are excluded from the public Git checkout by repository ignore rules. Do not claim byte-identical reproduction of the published result from a fresh clone alone.

## Reproducing the frozen experiments

Use Python 3.11 and the pinned environment:

```powershell
.\.venv\Scripts\python.exe -m pip install --only-binary=:all: -r backend/requirements.lock.txt
.\.venv\Scripts\python.exe -m pip check
```

Exact reproduction requires the specific frozen reference inputs described in each handoff. Those inputs are not included in this repository. If the maintainer supplies an authorized copy, preserve its original hashes and place it in the expected ignored dataset directory before using the preparation scripts.

Phase 6:

```powershell
.\.venv\Scripts\python.exe -m backend.researchlab.phase6.prepare
.\.venv\Scripts\python.exe -m backend.researchlab.phase6.train
.\.venv\Scripts\python.exe -m backend.researchlab.phase6.figures
```

Phase 6.1:

```powershell
.\.venv\Scripts\python.exe -m backend.researchlab.phase6_1.prepare
.\.venv\Scripts\python.exe -m backend.researchlab.phase6_1.train
.\.venv\Scripts\python.exe -m backend.researchlab.phase6_1.explain
.\.venv\Scripts\python.exe -m backend.researchlab.phase6_1.figures
.\.venv\Scripts\python.exe -m backend.researchlab.phase6_1.diagnostics
```

The `--acquire` option performs a new bounded registry acquisition. It can produce different eligible package identities and is a new temporal snapshot, not an exact reproduction of the frozen run. Re-running training can change timestamps and timing fields; compare the documented predictions, dataset hashes, split manifests, and artifact inventories rather than expecting every metadata byte to remain identical.

## Runtime artifacts and no-artifact behavior

The hosted Render Dockerfile copies the reviewed inference artifacts from `deployment/models/` into its runtime image. The source-controlled model trust manifests pin expected hashes. The application does not train a model during a request.

For a local environment where model artifacts are absent or rejected:

1. Start the API and query the ML status route; confirm it reports the model as unavailable.
2. Use registry/advisory-based verification modes for supported scans.
3. Treat model-specific scores, research previews, and SHAP explanations as unavailable rather than substituting a made-up value.

Existing research handoffs contain the exact artifact paths, frozen test commands, and prior validation results: [Phase 6 handoff](PHASE_6_HANDOFF.md) and [Phase 6.1 handoff](PHASE_6_1_HANDOFF.md). This checkout does include the selected runtime artifacts under `deployment/models/`; the raw training dataset and frozen preparation inputs are a separate matter.

## Do not overstate

- Synthetic labels do not establish that a name was actually hallucinated or intentionally registered for abuse.
- A model score is not a calibrated probability of maliciousness or safety.
- SHAP describes model behavior relative to its background set; it is not causal evidence.
- The unseen-transformation failure blocks Phase 6.1 promotion; do not tune against that already examined challenge.
- Registry presence, no matching OSV record, and no heuristic rule are not guarantees of safety.
