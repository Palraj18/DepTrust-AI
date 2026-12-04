# DepTrust AI Frontend (Phase 5)

React + Vite + Tailwind CSS v4 interface for **DepTrust AI – An Explainable Hybrid Framework for Detecting Hallucinated and Risky Software Dependencies in AI-Generated Code**.

## Prerequisites

- **Node.js**: `22.13.0` (verified with `npm 11.4.2`)
- **Running FastAPI Backend**: `http://127.0.0.1:8000` (see root [README.md](../README.md) and [backend/README.md](../backend/README.md))

## Installation

From the `frontend/` directory:

```powershell
cd frontend
npm ci
```

## Environment Configuration

Configure modern Supabase Auth keys locally; see [Supabase setup](../docs/SUPABASE_SETUP.md). Preserve existing configured files. For a fresh checkout:

```powershell
Copy-Item -LiteralPath '.env.example' -Destination '.env.local'
```

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `""` (empty) | Uses Vite dev/preview proxy (`/api` and `/health` → `http://127.0.0.1:8000`). Set to `http://127.0.0.1:8000` for direct loopback CORS requests. |
| `VITE_API_TIMEOUT_MS` | `65000` | Client abort timeout in milliseconds (aligned above backend 60s scan deadline). |
| `VITE_SUPABASE_URL` | `""` | Required: intended project URL for Supabase Auth. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `""` | Required: modern browser-safe publishable key. |

Never place Supabase secret/service-role keys or private credentials in `VITE_` variables.

## Startup Commands

Start the FastAPI backend from the repository root first:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

Then start the frontend development server from `frontend/`:

```powershell
cd frontend
npm run dev
```

Application URL: `http://localhost:5173/`

## Verification & Build Commands

```powershell
cd frontend
npm run lint
npm test
npm run build
npm run preview
```

## Implemented Routes

- `/` — Public landing page & interactive evidence pipeline preview
- `/dashboard` — Authenticated saved-scan operational dashboard
- `/scanner` — 4-mode scanner (`manual`, `package.json`, `requirements.txt`, `upload`)
- `/results` and `/results/:scanId` — Non-binary findings matrix, filters, expandable rows, and Package Detail Drawer
- `/explainability` — Evidence provenance, `metadata-rules-1` contributions, and reserved B1 ML slot
- `/vulnerabilities` — Exact-version OSV advisories, raw CVSS vectors, fixed boundaries, and malicious provenance
- `/history` — Private persistent history, search/filter, owned report lookup and deletion
- `/reports` — Canonical JSON preview & real backend `.json` / `.csv` downloads
- `/research` — Actual artifact-driven dataset audits, source-boundary comparison, timings, uncertainty and ML validation status
- `/settings` — Theme, density, reduced motion, loopback backend health diagnostics, and limits
- `/auth/login`, `/auth/register`, `/auth/forgot-password`, `/auth/callback`, `/reset-password` - active email authentication and recovery
- `/account` - private profile/preferences and password change


## Phase 6 (0.6.0)

Actual synthetic naming models, SHAP, local trusted artifacts and integrated hybrid reports are documented in [Phase 6 handoff](../docs/PHASE_6_HANDOFF.md). Install the full pinned Python lockfile for the current application; preserve existing configured environment files. The historical hallucination classifier remains unsupported; the trained synthetic model is an experimental naming indicator.


## Phase6.1 (0.6.1)

See [Phase6.1 handoff](../docs/PHASE_6_1_HANDOFF.md) for the expanded experiment, trusted candidate preview, failed promotion decision, exact commands and recovery. The active scan model remains Phase6; existing Auth/private ownership policies are preserved. Optional project/scan names are immutable report metadata.
