# DepTrust AI — final project status

As of **6 December 2026**, application version **0.8.1** has completed Phase 12 functional verification from checkpoint `7f5fc9742f20d4de8ec76be87267267387de9899`. Presentation: **12 December**. Semester 4 research-paper preparation remains future work.

**Ready for the documented local demonstration**, subject to Supabase and public registry/advisory availability. Two essential defects were corrected: null-SHAP project CSV export and inaccurate SHAP feature tooltips. The cinematic motherboard landing and Obsidian Observatory interface are preserved.

## Verified scope

- All requested scanning modes, built-in examples and all three strategies exercised. Scanned packages are never installed or executed.
- Real npm/PyPI/OSV evidence includes vulnerable pins, missing names/versions, ranges, scopes, unknown evidence and no-advisory matches.
- Genuine active Random Forest predictions and probability-space SHAP; no retraining. All 36 frozen model artifacts remain unchanged.
- Evidenced direct/transitive graph, inventory, recommendations, JSON/CSV and CycloneDX export.
- Real Redis/Celery background scan and explanation, authenticated SSE, cancellation, history, progress tracking and SHAP Studio.
- Login/logout, session restore, protected routes, private saved evidence and account isolation.
- Actual dashboard/history consistency, research aggregates, mobile light/dark checks and zero page errors in the focused browser tests.
- All seven Docker services healthy; Prometheus API/worker targets up; five Grafana dashboards accessible.
- Existing 19 non-fixture reports and trusted access records retain their hashes; disposable test accounts and their test reports removed.

Validation: **90 frontend tests**, **267 focused backend tests**, **44 post-fix export/project regressions**, **7 post-glossary tests**, **3 live browser tests**, lint, Ruff, production builds and representative live integrations. These are overlapping suites, not a sum of distinct tests. See [Phase 12 report](PHASE_12_REPORT.md) for evidence and reused historical coverage.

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

Prepare genuine saved reports and downloaded exports in the presenter's own account before the demonstration. Use them with their original timestamps if registry services fail; use downloaded evidence if Supabase is unavailable. No offline authenticated mode or report import is claimed.

## Final recovery checkpoint

Local Git tag: **`phase12-completed`**; exact commit: `git rev-parse phase12-completed`.

Archive: **`.git/deptrust-checkpoints/phase12-completed.zip`**, with adjacent **`phase12-completed.integrity.json`**. The embedded manifest identifies the exact commit and source/artifact hashes. CRC, per-file SHA-256, frozen baseline equality, Python source parsing and known-credential checks are verified by `backend/scripts/phase12_checkpoint.py`. Private environment files and hosted user data remain outside this source/artifact archive. Earlier checkpoints remain intact.

No deployment, production-scale load test, stack expansion or Phase 13 work was performed.
