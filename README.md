# DepTrust AI

Current application: **0.8.1**. Final Phase 12 functional verification continues checkpoint `7f5fc9742f20d4de8ec76be87267267387de9899`. Start with the [presentation demo guide](docs/DEMO_GUIDE.md), [verification report](docs/PHASE_12_REPORT.md), and [final project status](docs/FINAL_PROJECT_STATUS.md). The configured Docker frontend is http://localhost:5173; the API is http://127.0.0.1:8000. All seven services, genuine scan modes, saved exports, real Celery/SSE processing, and active-model SHAP were exercised. External-service and email-delivery limitations are documented. All **36 frozen ML artifacts**, research datasets, existing user reports, and the completed cinematic UI are preserved. No deployment or Phase 13 work was performed.

Phase 8.1 introduced the existing Docker, Redis and Celery framework, with protected Prometheus and Grafana monitoring. See the [Phase 8.1 report](docs/PHASE_8_1_REPORT.md), [infrastructure verification](docs/PHASE_8_1_INFRASTRUCTURE_TESTING.md), [measured performance](docs/PHASE_8_1_PERFORMANCE_REPORT.md) and [startup/handoff](docs/PHASE_8_1_HANDOFF.md). Historical Phase 8 results remain in the [Phase 8 report](docs/PHASE_8_REPORT.md).

The research dashboard also presents Phase 9.1 ecosystem-specific previews, source provenance, recorded algorithm comparisons and verified SHAP summaries. These models remain separate from inference; the active scan-time Random Forest is unchanged. See the [Phase 9.1 report](docs/PHASE_9_1_REPORT.md) and [consolidated source audit](docs/RESEARCH_SOURCE_AUDIT.md).

Phase 10 completion, verification results and the Phase 11 handoff are recorded in [the Phase 10 report](docs/PHASE_10_REPORT.md) and [handoff](docs/PHASE_11_HANDOFF.md).

The earlier document named [Phase 11 + 12 UI/UX report](docs/PHASE_11_12_REPORT.md) and its [Phase 13 handoff](docs/PHASE_13_HANDOFF.md) are historical design records. The final functional-verification Phase 12 is recorded separately in [PHASE_12_REPORT.md](docs/PHASE_12_REPORT.md); no further phase is started automatically.

Phase 11.1 award-quality creative UI/UX overhaul, OKLCH design system, WebGL/scroll storytelling, visual quality gate captures and WCAG 2.1 AA verification are recorded in [the Phase 11.1 report](docs/PHASE_11_1_REPORT.md). Phase 11.2 landing hero geometry, crystalline WebGL security lattice, and zoom-level (`50%`–`150%`) visual corrections are recorded in [the Phase 11.2 report](docs/PHASE_11_2_REPORT.md). Phase 11.3 ultra-premium cinematic landing experience (`PMREM` titanium/glass dependency intelligence engine, 10-section storytelling flow, live `/api/v1/research` summary cards, and responsive/zoom verification) is recorded in [the Phase 11.3 report](docs/PHASE_11_3_REPORT.md). Phase 11.3.1 machined hardware cybersecurity core, NVMe-style dependency modules, dual-strand optical-fiber conduits, procedural PBR textures, and before/after visual verification are recorded in [the Phase 11.3.1 report](docs/PHASE_11_3_1_REPORT.md). Phase 11.3.2 obsidian-black motherboard with instanced micro-components, engraved `DepTrust AI` + shield central processor branding, cut-aperture sapphire observation window revealing internal GLSL circuitry, numbered `1`–`6` contextual tooltips, and `320px`–`1920px` mobile UX corrections are recorded in [the Phase 11.3.2 report](docs/PHASE_11_3_2_REPORT.md). Phase 11.4 internal cybersecurity SaaS workspace redesign (Space Grotesk typography, persistent collapsible rail sidebar with Radix tooltips, semantic status charts, dependency graph clarity, defensive severity rendering, UTF-8 mojibake cleanup, and `0`-violation WCAG 2.1 AA visual verification preserving the Phase 11.3.2 landing page and all 36 frozen ML files) is recorded in [the Phase 11.4 report](docs/PHASE_11_4_REPORT.md). Phase 11.4.1 final internal application polish (dedicated `/jobs/:jobId/explanation` SHAP Explanation Studio, Decision Boundary Gauge, accessible cumulative waterfall table, background processing timeline, `370px`-spaced connected-node Dependency Graph, sticky-header `scroll-padding-top` fix, light/dark `CodeEditorSurface` with synchronized gutter scroll and copy control, desktop History report table, and Vulnerability summary filters) is recorded in [the Phase 11.4.1 report](docs/PHASE_11_4_1_REPORT.md). Phase 11.4.2 final security-intelligence UI polish (fluid `clamp()` typography, `:has()` table row selection, floating Dependency Graph hover Evidence HUD, SHAP waterfall interactive hover tooltips explaining each lexical feature and signed shift, animated SVG pipeline connectors for active jobs, Bento skeleton loading states, and `320px`–`1920px` + `150%` zoom + `reduced-motion` WCAG 2.1 AA verification) is recorded in [the Phase 11.4.2 report](docs/PHASE_11_4_2_REPORT.md). Phase 11.4.3 presentation demonstration examples across all 13 scan modes (`demoFixtures.js`, pure-JS Store ZIP builder, accidental-overwrite confirmation, and beginner-friendly Strategy labels) are recorded in [the Phase 11.4.3 report](docs/PHASE_11_4_3_REPORT.md).

**An Explainable Hybrid Framework for Detecting Hallucinated and Risky Software Dependencies in AI-Generated Code.** Individual MCA research project; final evaluation: 12 December 2026.

Phase 6 (0.6.0) adds five actually trained naming classifiers, a validation-selected Random Forest, genuine SHAP and integrated hybrid scan explanations. The experiment distinguishes synthetic naming variants from registry-listed references; its 58.2% held-out balanced accuracy is not real-world hallucination or malware detection accuracy. Phase 4 authentication/private history, Phase 4.1 responsiveness and Phase 5 evidence analytics remain available. Scanned dependencies are never installed or executed.

## Run on Windows PowerShell

The configured project is `kwkyzvpiuqieoyxiinxe`. The owner has filled the ignored root `.env` and `frontend/.env.local`. For a fresh checkout, follow [Supabase setup](docs/SUPABASE_SETUP.md), including migrations and modern API keys. Never overwrite configured files with blank examples.

For the configured checkout, no reinstall is needed:

```powershell
.\scripts\deptrust.ps1 start -ApiPort 8010 -FrontendPort 5180
.\scripts\deptrust.ps1 status
```

The script starts frontend, API and native durable worker. Use `stop` for cooperative shutdown or `restart -Service worker` for an individual service. Keep `.env` and `frontend/.env.local` private. Manual equivalent commands follow; dependency installation is only needed for a fresh environment.

Terminal 1, repository root, using the existing Python 3.11 environment:

```powershell
.\.venv\Scripts\python.exe -m pip install --only-binary=:all: -r backend/requirements.lock.txt
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

Terminal 2, repository root:

```powershell
cd frontend
npm ci
npm run dev
```

The configured script uses `http://localhost:5180` (API 8010), preserving another project on the default ports. Manual defaults below require free 8000/5173 ports. Open the matching frontend, register, verify your email and sign in. Existing confirmed accounts can sign in immediately. [Health](http://127.0.0.1:8000/api/v1/health) is public; scanner/history/report/profile/statistics endpoints require a real access token. Reports are saved to the account and survive refresh or backend restart. Historical evidence keeps its original timestamps; a new scan is needed for fresh verification. Database save failures are shown explicitly with an owner-only recovery/retry window.

The running backend remains restricted to loopback hosts, peers and frontend origins. No public deployment was performed. Review production and SMTP requirements in [setup](docs/SUPABASE_SETUP.md). The scanner remains a direct-dependency research prototype; registry presence does not establish safety, unknown evidence is not absence, and caller-declared AI origin is not independently proven.

## Verify

```powershell
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m pytest -m live backend/tests/test_live.py -q
.\.venv\Scripts\python.exe -m pip check
cd frontend
npx vitest run --maxWorkers=2
npm run lint
npm run build
```

Default tests mock external systems. The live registry tests query npm/PyPI/OSV with test identity fixtures. Separate opt-in two-account live Supabase and Edge browser checks are documented in [Phase 4 report](docs/PHASE_4_REPORT.md). No operational statistics are presented as scientific evaluation results.

## Phase 6.1 optimization

Version0.6.1 adds a6,597-row expanded synthetic experiment,8 algorithms, grouped search, calibrated Linear SVM, actual complete-function SHAP, model comparison/curve analytics, named scans and guarded rollback. The candidate improves the new holdout but fails unseen-transformation generalization, so Phase6 remains active. See [technical report](docs/PHASE_6_1_ML_REPORT.md), [dataset audit](docs/PHASE_6_1_DATASET_AUDIT.md), [comparisons](docs/PHASE_6_1_MODEL_COMPARISON.md), [tests/screenshots](docs/PHASE_6_1_TESTING.md) and [commands/recovery](docs/PHASE_6_1_HANDOFF.md).

## Phase 6 ML

See [technical report](docs/PHASE_6_ML_REPORT.md), [model card](docs/PHASE_6_MODEL_CARD.md), [feature definitions](docs/PHASE_6_FEATURES.md), [tests](docs/PHASE_6_TESTING.md) and [reproduction/startup handoff](docs/PHASE_6_HANDOFF.md). The trained artifacts are local and Git-ignored; missing artifacts produce explicit unavailable states.

## Project documents

- [Phase 4.1 responsive audit and screenshots](docs/PHASE_4_1_RESPONSIVE_AUDIT.md)
- [Consolidated Phase 5 report](docs/PHASE_5_REPORT.md), [dataset audits](docs/DATASET_AUDIT.md), [ML methodology](docs/ML_METHODOLOGY.md), [evaluation](docs/MODEL_EVALUATION.md), [research results](docs/RESEARCH_RESULTS.md), [testing](docs/PHASE_5_TESTING_REPORT.md), and [handoff](docs/PHASE_5_HANDOFF.md)

- [Phase 4 implementation and test report](docs/PHASE_4_REPORT.md), [Supabase setup](docs/SUPABASE_SETUP.md), [database schema](docs/DATABASE_SCHEMA.md), [authentication flow](docs/AUTHENTICATION_FLOW.md), and [security policies](docs/SECURITY_POLICIES.md)
- [Frontend setup and scripts](frontend/README.md)
- [Phase 3.5 UI/UX report](docs/PHASE_3_5_REPORT.md), [UI/UX audit](docs/UI_UX_AUDIT.md), [design system](docs/DESIGN_SYSTEM.md), [performance report](docs/PERFORMANCE_REPORT.md), and [responsive testing](docs/RESPONSIVE_TESTING.md)
- [Frontend implementation](docs/FRONTEND_IMPLEMENTATION.md), [frontend testing report](docs/FRONTEND_TESTING_REPORT.md), and [Phase 3 report](docs/PHASE_3_REPORT.md)
- [Backend commands and examples](backend/README.md)
- [Frontend API contract](docs/API_CONTRACT.md) and generated [OpenAPI](docs/openapi.json)
- [Implementation and scoring rules](docs/BACKEND_IMPLEMENTATION.md)
- [Security design and boundaries](docs/SECURITY_DESIGN.md)
- [Actual test results](docs/TESTING_REPORT.md) and [Phase 2 report](docs/PHASE_2_REPORT.md)
- [Phase 1 research report](docs/PHASE_1_REPORT.md), [research methodology](research/METHODOLOGY.md), and [dataset analysis](research/DATASET_ANALYSIS.md)

Earlier phase documents are historical records. Phase 4 supersedes their unauthenticated and session-only storage descriptions. Phase 6 supersedes earlier blanket statements that no model is trained; historical hallucination classification remains unsupported.
