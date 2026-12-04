# Backend ? authenticated dependency scanner

Use the existing root Python 3.11 `.venv`; do not create another environment inside `backend/`. Run from the repository root:

```powershell
.\.venv\Scripts\python.exe -m pip install --only-binary=:all: -r backend/requirements.lock.txt
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

Configure the ignored root `.env` following [Supabase setup](../docs/SUPABASE_SETUP.md). Modern publishable and backend-only secret keys are required for private identity/persistence operations. No registry, OSV, LLM or legacy Supabase key is needed. `requirements.txt` pins direct runtime dependencies; the lock includes transitive and test dependencies. No scanned package or ML library is installed.

Use one local worker. Loopback Host, peer and Origin restrictions remain active alongside token authentication. Swagger is at `http://127.0.0.1:8000/docs`; health is public at `/api/v1/health`. Enter a real Supabase access JWT in Swagger's Authorize control to exercise private endpoints. Do not share or record tokens. Browser authentication and all four scanning modes are available at `http://localhost:5173`.

The [API contract](../docs/API_CONTRACT.md) documents scan payloads, private history, pagination, owned exports/deletion, retry, profile and dashboard. Every private route validates identity. Reads use the caller JWT with RLS; only trusted persistence uses the backend secret. Saved reports survive restarts. Failed saves return completed evidence marked unsaved and offer bounded owner-only recovery, not a false save confirmation.

```powershell
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m pytest -m live backend/tests/test_live.py -q
.\.venv\Scripts\python.exe -m backend.scripts.phase4_live
.\.venv\Scripts\python.exe -m backend.scripts.phase4_live --cleanup
```

The first suite mocks external services. The second queries public registry/OSV APIs with injected test identity/storage. The third is explicitly opt-in, creates two real temporary accounts and tests real Auth/RLS/persistence; clean them up after browser testing. See [Phase 4 report](../docs/PHASE_4_REPORT.md) for actual results and email-delivery limitations.

`app/auth.py` validates identity; `database.py` encapsulates RLS-backed data access; `private_scans.py` coordinates saves and owner-only recovery. Existing parser, upstream, registry, OSV, rule engine and export code retain their protections. `backend/examples/` contains scan inputs with intentionally old versions, not install instructions. The former unauthenticated smoke script is historical Phase 2 tooling; use the authenticated UI or Phase 4 verification script.

## Phase 5 research

`GET /api/v1/research` exposes fixed-path public aggregate experiments; it does not read private account records. The API never loads model binaries. Optional figure dependencies are pinned in `requirements-research.txt`; the complete environment lock now includes them. See [reproduction and handoff](../docs/PHASE_5_HANDOFF.md) and [Phase 5 report](../docs/PHASE_5_REPORT.md).


## Phase 6 (0.6.0)

Actual synthetic naming models, SHAP, local trusted artifacts and integrated hybrid reports are documented in [Phase 6 handoff](../docs/PHASE_6_HANDOFF.md). Install the full pinned Python lockfile for the current application; preserve existing configured environment files. The historical hallucination classifier remains unsupported; the trained synthetic model is an experimental naming indicator.


## Phase6.1 (0.6.1)

See [Phase6.1 handoff](../docs/PHASE_6_1_HANDOFF.md) for the expanded experiment, trusted candidate preview, failed promotion decision, exact commands and recovery. The active scan model remains Phase6; existing Auth/private ownership policies are preserved. Optional project/scan names are immutable report metadata.


## Phase 7 (0.7.0)

Advanced bounded static intake and project intelligence reuse the original scanner and private writer. See [architecture](../docs/PHASE_7_SCANNING_ARCHITECTURE.md), [format matrix](../docs/PHASE_7_SUPPORTED_FORMATS.md) and [startup/verification commands](../docs/PHASE_7_HANDOFF.md). Dependencies are pinned in requirements.txt and the full existing-environment requirements.lock.txt. Do not retrain or promote the research candidate.


## Phase 8 durable jobs and operations

The configured native checkout can use `./scripts/deptrust.ps1 start` from the project root. The native worker command is `.\.venv\Scripts\python.exe -m backend.app.jobs.worker`; Linux containers run Celery. Enable durable jobs only after confirming the migration history. Redis cache and broker URLs stay empty for native PostgreSQL polling. Preserve existing ML pins; Locust and pip-audit run in the separate `.load-venv` and are not runtime dependencies.

See [Phase 8 architecture](../docs/PHASE_8_ARCHITECTURE.md), [native/container commands](../docs/PHASE_8_DOCKER_GUIDE.md), [safe admin provisioning](../docs/PHASE_8_ADMIN_GUIDE.md) and the updated [API contract](../docs/API_CONTRACT.md). `/api/v1/ready` reports actual critical dependencies; `/metrics` is protected. Default queue/admission limits remain enforced in PostgreSQL when Redis is absent. JSON task messages contain UUIDs only. No new report body supplied by a user is trusted as verified evidence.
