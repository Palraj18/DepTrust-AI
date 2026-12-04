# Phase 4.1 / Phase 5 handoff and reproduction

The application is version 0.5.0. Phase 4.1 is complete with its original responsive/accessibility/auth evidence retained. Phase 5 supplies actual evidence studies and a results frontend; ML is deliberately unavailable after both initial and supplementary audits failed the planned independent-data gate. No public deployment, database migration or SMTP configuration was performed.

## Run the application

From the project root, using the existing Python 3.11 virtual environment and configured ignored `.env` / `frontend/.env.local`:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

Second terminal, project root:

```powershell
cd frontend
npm run dev
```

Open `http://localhost:5173`. Research is at `/research`. Do not start duplicate servers if these ports are already running. Browser registration/verification and private scanning use the existing intended Supabase project. [Setup](SUPABASE_SETUP.md) covers modern keys and email restrictions. Do not overwrite configured environments.

## Restore dependencies on this machine

```powershell
.\.venv\Scripts\python.exe -m pip install --only-binary=:all: -r backend/requirements.lock.txt
.\.venv\Scripts\python.exe -m pip check
cd frontend
npm ci
```

The full Python lock reproduces the tested API/test/figure environment. API direct dependencies are still in `requirements.txt`; optional plotting requirements are separately listed in `requirements-research.txt`. No scikit-learn, SHAP, torch, paid LLM client or upstream serialized model is required. Browser tests use installed Microsoft Edge.

## Reproduce the research pipeline

Run from the project root. Commands acquire only the reviewed small text sources, not the 9.9 GB artifact. Live registries change, so a later rerun may yield different current evidence or timings. Frozen artifacts reproduce the recorded calculations without asserting that remote services are unchanged.

```powershell
.\.venv\Scripts\python.exe -m backend.researchlab.acquire
.\.venv\Scripts\python.exe -m backend.researchlab.audit
.\.venv\Scripts\python.exe -m backend.researchlab.supplementary
.\.venv\Scripts\python.exe -m backend.researchlab.revalidate
.\.venv\Scripts\python.exe -m backend.researchlab.evaluate_live
.\.venv\Scripts\python.exe -m backend.researchlab.evaluate_controls
.\.venv\Scripts\python.exe -m backend.researchlab.benchmark_scale
.\.venv\Scripts\python.exe -m backend.researchlab.figures
.\.venv\Scripts\python.exe -m backend.researchlab.assemble
```

The four advisory source records are already frozen in `research/results/advisory_sources.json`, with [attribution](../research/results/ADVISORY_ATTRIBUTION.md). Cases are versioned in `research/advisory_cases.json`; review them before changing any expectation. No code in these sources is executed. Do not load the companion repository's model files.

Offline calculations and figure regeneration need only existing artifacts; rerunning acquisition or live studies is unnecessary to view the app. `.git/deptrust-checkpoints/before-phase4-1-and-5.zip` preserves 174 original source files and a digest manifest without keys. Extract to a separate review directory rather than overwriting working changes. No Git reset or forced overwrite was performed. A completed, credential-scanned source checkpoint is also saved at `.git/deptrust-checkpoints/phase4-1-and-5-completed.zip`.

## Verification commands

```powershell
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m pytest -m live backend/tests/test_live.py -q
.\.venv\Scripts\python.exe -m compileall -q backend/app backend/researchlab backend/scripts
.\.venv\Scripts\python.exe -m pip check
cd frontend
npm test
npm run lint
npm run build
```

For opt-in account/browser verification, first run the local servers and create isolated fixtures:

```powershell
.\.venv\Scripts\python.exe -m backend.scripts.phase4_live --output docs/test-results/phase5-live.json
cd frontend
$env:DEPTRUST_LIVE_BROWSER='1'
$env:DEPTRUST_BROWSER_REPORT='../docs/test-results/phase5-browser-all.json'
$env:DEPTRUST_BROWSER_OUTPUT='./test-results/phase5-final'
npx playwright test
cd ..
.\.venv\Scripts\python.exe -m backend.scripts.phase4_live --cleanup
```

Default frontend unit tests do not contact Supabase. The opt-in script creates reserved-domain test accounts, checks actual ownership/RLS and writes credentials only to an ignored fixture. Clean up after browser tests, not during them. The browser reporter uses no trace/video or saved auth storage. Public research-only browser tests do not require fixture accounts. Full test definitions and actual outcomes are in [testing report](PHASE_5_TESTING_REPORT.md).

## Continuation and next phase

No valid model has been withheld from deployment: none was trained. A new supervised experiment requires an independently reviewed corpus, enough nonoverlapping package/prompt families, declared label semantics and a preregistered external split. Keep current source evidence authoritative. Review the [limitations](RESEARCH_LIMITATIONS.md) with a supervisor before claiming novelty or accuracy in the paper/viva.

Independent manual work remains real-inbox SMTP/verification/reset testing, plan-dependent leaked-password protection, physical-device/browser accessibility review and broader adversarial/advisory cohorts. Keep the backend local until a separate production security/deployment design is reviewed. Do not download the deferred large artifact or introduce paid services as part of routine continuation.
