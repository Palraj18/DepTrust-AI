# DepTrust AI — final project status

> **Historical snapshot (6 December 2026):** the statements below describe the locally verified state on that date. Vercel/Render deployment configuration was added later; see the root [README](../README.md) for the 25 December 2026 live health and readiness observation.

As of **6 December 2026**, application version **0.8.1** has completed Phase 12 functional verification and Phase 12.1 Google OAuth integration. Phase 12.1 implementation checkpoint: `d48b036`; final tag: `phase12-1-completed`. Presentation: **12 December**. Semester 4 research-paper preparation remains future work.

**Ready for the documented local demonstration**, subject to Supabase and public registry/advisory availability. Two essential defects were corrected: null-SHAP project CSV export and inaccurate SHAP feature tooltips. The cinematic motherboard landing and Obsidian Observatory interface are preserved.

## Verified scope

- All requested scanning modes, built-in examples and all three strategies exercised. Scanned packages are never installed or executed.
- Real npm/PyPI/OSV evidence includes vulnerable pins, missing names/versions, ranges, scopes, unknown evidence and no-advisory matches.
- Genuine active Random Forest predictions and probability-space SHAP; no retraining. All 36 frozen model artifacts remain unchanged.
- Evidenced direct/transitive graph, inventory, recommendations, JSON/CSV and CycloneDX export.
- Real Redis/Celery background scan and explanation, authenticated SSE, cancellation, history, progress tracking and SHAP Studio.
- Login/logout, session restore, protected routes, private saved evidence and account isolation.
- Google OAuth on login and registration pages; the user reports successful manual authentication, but the account type, entry page, and post-login steps are not recorded. Returning-user and genuinely first-time registration flows are not separately documented. See [Phase 12.1 report](PHASE_12_1_REPORT.md).
- Actual dashboard/history consistency, research aggregates, mobile light/dark checks and zero page errors in the focused browser tests.
- All seven Docker services healthy; Prometheus API/worker targets up; five Grafana dashboards accessible.
- Existing 19 non-fixture reports and trusted access records retain their hashes; disposable test accounts and their test reports removed.

Validation: **90 frontend tests**, **267 focused backend tests**, **44 post-fix export/project regressions**, **7 post-glossary tests**, **3 live browser tests**, lint, Ruff, production builds and representative live integrations. These are overlapping suites, not a sum of distinct tests. See [Phase 12 report](PHASE_12_REPORT.md) for evidence and reused historical coverage.

Phase 12.1 additionally passed **38 frontend authentication tests**, **18 backend authentication tests**, **2 focused browser checks**, frontend lint and production build before manual confirmation. These completed tests were reused, not rerun during finalization. All seven Docker services remain healthy; the recovery check verifies all 36 frozen models and the frozen dataset inventory without executing them. Finalization does not modify existing user data or reports.

## Architecture and actual stack

React 19 + Vite frontend uses React Router, TanStack Query, Radix UI, Tailwind CSS, Recharts, React Flow, Motion and Three.js. Nginx serves the built application and proxies API/SSE requests. FastAPI/Pydantic provides authenticated Python APIs; HTTPX queries public npm/PyPI registries, OSV and public GitHub snapshots. Bounded static parsers build the evidenced project inventory; scanned code is not executed.

Hosted Supabase Auth + PostgreSQL/RLS persist account-scoped reports and job state. Celery runs durable jobs through a separate Redis broker; another Redis provides caches. Scikit-learn Random Forest supplies the active experimental lexical score, explained by genuine SHAP. Research-only artifacts remain separate. Prometheus and Grafana provide existing protected monitoring. This preserves the seven local Docker services plus the existing external Supabase project.

## Startup, shutdown and presentation

Run from the configured checkout with Docker Desktop available:

```powershell
docker compose --env-file infra/.env up -d
docker compose --env-file infra/.env ps
Invoke-RestMethod http://127.0.0.1:8000/api/v1/ready
docker compose --env-file infra/.env stop
docker compose --env-file infra/.env restart
```

Frontend: http://localhost:5173. API docs: http://127.0.0.1:8000/docs. Prometheus: http://127.0.0.1:9090. Grafana: http://127.0.0.1:13000. Stop/start preserves volumes; never use `down -v` or reset the database. Preserve ignored configuration and external secrets. Full instructions and the 8-minute sequence: [DEMO_GUIDE.md](DEMO_GUIDE.md).

## Remaining limits and unverified claims

Registry presence is not safety. No advisory match does not exclude unknown vulnerabilities. Source/range declarations do not establish installed versions; transitive relationships require available lockfile evidence. Some genuine scans returned partial coverage and registry uncertainty. Job counters are stage-specific and fast SSE snapshots can skip intermediate states. Successful retry after an induced live infrastructure failure was not forced in Phase 12; existing fault/retry and regression evidence is retained.

SMTP delivery, verification/recovery-email clicks and fresh-machine installation were not verified. Public GitHub depends on connectivity/rate limits. History depends on Supabase. Synthetic naming metrics do not establish real-world malware/hallucination detection accuracy. Prior broader accessibility, zoom, pan, responsiveness and fault coverage was reused; this was a focused final verification, not a repetition of every historical test.

For Google, the account type and entry page used in the reported manual test are unknown. First-time registration, returning-user login, dashboard/session persistence, logout, a distinct automatic-linking scenario, timed token refresh and cross-account access attempts between two real Google accounts were not separately confirmed. Provider-independent ownership tests remain valid; Google/Supabase network access and consent-app audience restrictions still apply.

Prepare genuine saved reports and downloaded exports in the presenter's own account before the demonstration. Use them with their original timestamps if registry services fail; use downloaded evidence if Supabase is unavailable. No offline authenticated mode or report import is claimed.

## Final recovery checkpoint

Final local Git tag: **`phase12-1-completed`**; exact commit: `git rev-parse phase12-1-completed`.

Archive: **`.git/deptrust-checkpoints/phase12-1-completed.zip`**, with adjacent **`phase12-1-completed.integrity.json`**. The embedded manifest identifies the exact commit and source/artifact hashes. CRC, per-file SHA-256, frozen baseline equality, Python source parsing and known-credential checks are verified by `backend/scripts/phase12_checkpoint.py` using `main('12-1')`. Private environment files and hosted user data remain outside this source/artifact archive. The earlier `phase12-completed` tag/archive and all earlier checkpoints remain intact.

No deployment, production-scale load test, stack expansion or Phase 13 work was performed.
