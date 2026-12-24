# DepTrust AI

<p align="center">
  <strong>Evidence-first dependency risk analysis for AI-assisted software</strong><br>
  Verify package identity and known advisories before a dependency reaches your build.
</p>

<p align="center">
  <a href="https://deptrust-ai.vercel.app/"><img src="https://img.shields.io/website?url=https%3A%2F%2Fdeptrust-ai.vercel.app&label=frontend%20demo" alt="Frontend demo status"></a>
  <img src="https://img.shields.io/badge/version-0.8.1-7257ff" alt="Version 0.8.1">
  <a href="https://github.com/Palraj18/DepTrust-AI/issues"><img src="https://img.shields.io/github/issues/Palraj18/DepTrust-AI" alt="GitHub issues"></a>
  <a href="https://github.com/Palraj18/DepTrust-AI/stargazers"><img src="https://img.shields.io/github/stars/Palraj18/DepTrust-AI" alt="GitHub stars"></a>
</p>

> **Scope:** DepTrust AI is a research-oriented static analysis tool, not a package installer, malware scanner, or guarantee that a dependency is safe. Registry presence and an empty advisory result do not establish safety.

## Overview

DepTrust AI checks npm and PyPI dependency declarations against public registry metadata and OSV advisories. It keeps observed facts, incomplete evidence, deterministic review rules, and an experimental naming model distinct in its reports. The application can analyze package lists and supported manifests, lockfiles, source files, ZIP uploads, and public GitHub repositories without installing or executing scanned packages.

- **Live frontend:** [deptrust-ai.vercel.app](https://deptrust-ai.vercel.app/)
- **Source and issue tracker:** [Palraj18/DepTrust-AI](https://github.com/Palraj18/DepTrust-AI)
- **Maintainer:** Palraj Thevar
- **Current application package version:** `0.8.1` ([frontend/package.json](frontend/package.json))
- **License:** MIT applies only to the original source code explicitly scoped in [LICENSE](LICENSE), with the notice `Copyright (c) 2026 Palraj Thevar`. Datasets, models, schemas, dependencies, assets, reports, and other repository contents have separate terms or are not licensed by that grant; see the [licensing review](docs/LICENSING.md) and [third-party notices](THIRD_PARTY_NOTICES.md).

On 25 December 2026, the Vercel frontend and proxied API process-health endpoint returned **HTTP 200**. The API readiness endpoint returned **HTTP 503** (`ready: false`): the database and worker checks were healthy, but the model check was false; the optional cache was unavailable and the broker check was null. The API process is reachable, but model-backed and background features may be degraded. Recheck readiness before relying on those features. Hosting configuration is documented in [VERCEL_RENDER_DEPLOYMENT_GUIDE.md](VERCEL_RENDER_DEPLOYMENT_GUIDE.md); deployment settings have not been changed as part of this documentation work.

## What it does

- Checks npm/PyPI package names and exact versions against their public registries.
- Queries OSV for known advisories when an exact version can be assessed; version ranges and unresolved pins remain explicitly incomplete.
- Supports manual names, `package.json`, `requirements.txt`, selected lockfiles, source-code imports, bounded project inputs, ZIP archives, and public GitHub repository snapshots.
- Explains findings with source evidence, deterministic rules, and (when available) the active experimental naming model and SHAP.
- Saves private, account-scoped reports and offers JSON, CSV, and CycloneDX exports.
- Offers bounded background jobs; the hosted Render profile uses its configured native job path. Optional local/container profiles also document Celery/Redis.
- Treats unknown registry, network, and advisory states as unknown instead of reporting a false clean result.

## Screenshot

![DepTrust AI landing page and illustrative dependency evidence panel](docs/test-results/phase11-3-1-after-desktop-1440-dark.png)

The embedded screenshot is a checked-in browser capture, not a claim that the current hosted API is healthy. More screenshots and the complete historical verification records are indexed in [Project history](docs/PROJECT_HISTORY.md).

## Architecture

```mermaid
flowchart LR
    U[Developer browser] --> V[Vercel: React and Vite]
    V -->|same-origin /api rewrite| R[Render: FastAPI]
    R --> P[Bounded static parsers]
    P --> N[npm and PyPI registries]
    P --> O[OSV advisories]
    R --> S[Supabase Auth, PostgreSQL and private job storage]
    R --> J[Native background jobs]
    R --> M[Active synthetic naming model and SHAP]
    M -. separate experimental signal .-> R
    C[Optional local/container profile] -. Celery and Redis .-> R
```

The model signal does not override registry or advisory evidence. The hosted profile and optional local profiles are not identical; see the [deployment guide](VERCEL_RENDER_DEPLOYMENT_GUIDE.md) and [architecture notes](docs/PHASE_8_ARCHITECTURE.md).

## Technology

| Area | Technologies |
| --- | --- |
| Web client | React 19, Vite, JavaScript, Tailwind CSS, Radix UI, React Router |
| API and scanning | Python 3.11, FastAPI, Pydantic, HTTPX, bounded parsers |
| Evidence sources | npm registry, PyPI, OSV |
| Identity and persistence | Supabase Auth, PostgreSQL, row-level security, private storage |
| Research ML | scikit-learn, SHAP, NumPy, SciPy, pandas; optional comparison libraries |
| Hosting | Vercel frontend and Render API configuration; optional Docker/Compose profiles |

## Run locally

### Prerequisites

- Windows PowerShell examples below; adapt paths and activation for your shell.
- Python **3.11** and Node.js **22.13.0** (the version verified in the frontend setup guide).
- Access to the maintainer-configured Supabase project and its appropriate modern publishable and backend-only secret keys for authenticated persistence. These are not included in the repository. The current backend intentionally restricts its Supabase project; independent Supabase provisioning is not yet a supported contributor workflow.

### Install

```powershell
git clone https://github.com/Palraj18/DepTrust-AI.git
Set-Location DepTrust-AI
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --only-binary=:all: -r backend/requirements.lock.txt
Copy-Item .env.example .env
Copy-Item frontend\.env.example frontend\.env.local
```

Configure the copied local files using authorized project values and follow [Supabase setup](docs/SUPABASE_SETUP.md). Do not commit `.env`, `frontend/.env.local`, access tokens, or server-only keys. Never place a Supabase secret key in a `VITE_` variable. If you do not have authorized Supabase credentials, you can still run the unit suites; authenticated local workflows will not be available.

Start the API from the repository root:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

In a second terminal:

```powershell
Set-Location frontend
npm ci
npm run dev
```

Open <http://localhost:5173>. The default app uses registry/OSV requests and requires network access. The API health route is <http://127.0.0.1:8000/api/v1/health>.

### Linux and macOS Setup

The following commands adapt the Windows installation steps for Bash or Zsh.

#### 1. Clone the repository

```bash
git clone https://github.com/Palraj18/DepTrust-AI.git
cd DepTrust-AI
```

#### 2. Create a Python virtual environment

```bash
python3.11 -m venv .venv
source .venv/bin/activate
```

#### 3. Install backend dependencies

```bash
python -m pip install --only-binary=:all: -r backend/requirements.lock.txt
```

Binary package availability may vary by operating system and processor architecture.

#### 4. Configure environment files

```bash
cp -n .env.example .env
cp -n frontend/.env.example frontend/.env.local
```

Follow the [Supabase setup guide](docs/SUPABASE_SETUP.md)
for authorized configuration. Authenticated workflows require
access to the configured Supabase project.

#### 5. Start the backend

```bash
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

#### 6. Start the frontend

Open a second terminal from the repository root.

```bash
cd frontend
npm ci
npm run dev
```

#### 7. Run backend checks

From the repository root with the virtual environment activated:

```bash
python -m pytest -q
python -m pip check
```

#### Local Development URLs

| Service | URL |
|---------|-----|
| Frontend | http://localhost:5173 |
| Backend | http://127.0.0.1:8000 |

These commands are adapted from the Windows setup instructions
and have not been independently tested on Linux or macOS.

### Verify

Run from the repository root:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m pip check
```

Run frontend checks from `frontend/`:

```powershell
npm run lint
npm test
npm run build
```

Live integration tests are opt-in and use real external services; read the testing handoffs before running them. Do not point fixture-account tests at real users.

## Research: measured results and limits

The primary trained model is **not** a real-world hallucination or malware classifier. Phase 6 trained a Random Forest to distinguish **generator-created naming variants** from unaltered registry-listed references. Its frozen family-held-out test balanced accuracy was **58.16%** (147 test samples; 370 parents and 309 families overall). The labels describe the synthetic generation process, not maliciousness, AI authorship, or safety. A registered reference is not necessarily benign.

Phase 6.1 evaluated a larger, separate cohort. Its calibrated Linear SVM candidate reached **67.78%** balanced accuracy on the in-distribution holdout but only **47.33%** on the unseen-transformation challenge. It failed the predeclared promotion gate and is **not active**. The active scan-time model remains Phase 6 `synthetic-naming-v1`; Phase 6.1 is research-preview-only.

Both experiments have narrow cohorts, synthetic labels, heuristic family grouping, limited independent validation, and no prospective real-world validation. They must not be interpreted as security probabilities or automated package-install recommendations. Full metrics, methodology, source review, dataset caveats, SHAP validation, and reproduction commands are in [Research reproducibility](docs/RESEARCH_REPRODUCIBILITY.md), the [Phase 6 report](docs/PHASE_6_ML_REPORT.md), and the [Phase 6.1 report](docs/PHASE_6_1_ML_REPORT.md).

Historical Phase 1–12 reports and handoffs are preserved; use the [project history index](docs/PROJECT_HISTORY.md). No research report or result has been deleted for this README redesign.

## Security, contribution, and license

- Read [SECURITY.md](SECURITY.md) before reporting a vulnerability. Do not post exploit details or credentials in a public issue.
- See [CONTRIBUTING.md](CONTRIBUTING.md) for development and review expectations.
- Follow the project [Code of Conduct](CODE_OF_CONDUCT.md).
- **The root [LICENSE](LICENSE) grants MIT rights only to the original source-code files and paths it explicitly lists.** It is not a blanket license for the repository. Upstream licenses apply only to their covered material, not automatically to other files. Do not assume public availability grants reuse rights. Review the [approved scope and exclusions](docs/MIT_LICENSE_PROPOSAL.md), [licensing audit](docs/LICENSING.md), and [third-party notices](THIRD_PARTY_NOTICES.md).

## Documentation

- [Research reproduction, active models, datasets, and limitations](docs/RESEARCH_REPRODUCIBILITY.md)
- [Project history and archived phase reports](docs/PROJECT_HISTORY.md)
- [Local Supabase setup](docs/SUPABASE_SETUP.md)
- [Vercel/Render deployment guide](VERCEL_RENDER_DEPLOYMENT_GUIDE.md)
- [API contract](docs/API_CONTRACT.md)
- [Testing and final project status](docs/FINAL_PROJECT_STATUS.md)
- [MIT license scope and exclusions](docs/MIT_LICENSE_PROPOSAL.md)
- [Changelog](CHANGELOG.md)

---

Maintained by **Palraj Thevar**. Stars, user counts, and contributor statistics are shown only by GitHub's live repository pages; this README makes no adoption or popularity claims.
