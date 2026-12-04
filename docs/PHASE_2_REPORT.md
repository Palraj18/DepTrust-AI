# DepTrust AI: Phase 2 completion report

Completed **4 December 2026**. Backend/scanner version **0.2.0**. Phase 1 research documents remain the methodological baseline; Phase 2 implements the core local scanner without waiting for Supabase credentials or ML datasets.

## 1. Files created or modified

Created a modular backend under `backend/app/`: configuration, strict schemas, parsers, fixed-origin HTTP, registry adapters, OSV adapter, explanation/scoring engine, scan orchestration, caching/reports, security middleware, error handling and future extension protocols. Created `backend/tests/`, `backend/scripts/smoke.py`, and scan-only manifest examples.

Created [backend instructions](../backend/README.md), direct/dev [requirements](../backend/requirements.txt) and a complete [26-package lock](../backend/requirements.lock.txt). Added root [README](../README.md), [.env.example](../.env.example), [pytest.ini](../pytest.ini), and updated [.gitignore](../.gitignore) to exclude local report downloads.

Created [API contract](API_CONTRACT.md), [implementation/scoring details](BACKEND_IMPLEMENTATION.md), [security design](SECURITY_DESIGN.md), [testing report](TESTING_REPORT.md), and this report. Generated [OpenAPI](openapi.json), [real scan](examples/live_scan.json), [live smoke summary](examples/live_integration_summary.json), and separate [mocked](test-results/unit.xml)/[live](test-results/live.xml) JUnit records.

## 2. Features implemented

Working FastAPI API with validation, versioned routes, health, Swagger/OpenAPI, settings, structured logs, CORS, sanitized errors, request/declaration/time limits, bounded concurrency, admission/rate control, retries, caches and partial reports. Supports package.json, a documented requirements.txt subset, manual inputs and UTF-8 uploads. Context-preserving deduplication retains different pins as separate units.

Real npm/PyPI registry evidence, corroborated absence, missing-version detection, metadata/deprecation/yanking observations, exact-version OSV advisories, severity vectors, fixed boundaries, alias merging and reported-malicious provenance. Explanations carry sources, timestamps, digests, limitations and recommendations. The metadata heuristic index is configurable and explicitly not a probability or trained model.

## 3. Dependencies installed

Inside the existing root `.venv` only: FastAPI **0.165.1**, Uvicorn **0.55.0**, HTTPX **0.28.1**, Pydantic **2.14.4**, pydantic-settings **2.16.4**, packaging **26.4**, python-multipart **0.0.34**, pytest **9.2.0**, and their pinned transitive dependencies. Installation used binary wheels only. The complete tested lock contains **26 package pins**, excluding preexisting pip/setuptools bootstrap tools. No ML, frontend or Supabase SDK was installed, and no scanned package was installed.

## 4. API endpoints

- `GET /api/v1/health` (`/health` alias)
- `POST /api/v1/scans/packages`
- `POST /api/v1/scans/manifests`
- `POST /api/v1/scans/uploads`
- `GET /api/v1/scans/{scan_id}`
- `GET /api/v1/scans/{scan_id}/report.json`
- `GET /api/v1/scans/{scan_id}/report.csv`

Every successful scan returns its generated report. Local report retrieval is ephemeral, not authenticated user history.

## 5. Backend startup command

From the repository root in Windows PowerShell:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

Use one worker and keep it on loopback. Installation/reproduction commands and sample scans are in [backend/README.md](../backend/README.md).

## 6. Swagger URL

[http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs). OpenAPI is `/openapi.json`, ReDoc `/redoc`. Swagger HTML was fetched successfully; browser/CDN asset rendering was not tested.

## 7. Automated test results

**104 deterministic mocked tests passed; zero failures/errors; three live tests deselected.** The final recorded default run took **1.66 seconds**. It covers parsing, evidence distinctions, scoring/explanations, failures, bounded resources, SSRF boundaries, local access and report/export behavior. [Detailed report and JUnit record](TESTING_REPORT.md).

## 8. Live integration results

**Three opt-in real package/OSV tests passed** in **4.48 seconds**: npm lodash 4.17.20, PyPI requests 2.19.1 and scoped npm @types/is-number 3.0.0. The first two produced source advisory matches; the third had none at check time. Separate actual localhost checks passed health, documentation/schema, manual/manifest/upload scans, report retrieval and JSON/CSV exports. React's large metadata case now preserves exact identity facts and discloses incomplete enrichment. [Live evidence](examples/live_integration_summary.json).

## 9. Example actual scan output

Selected fields from the recorded seven-unit real localhost scan:

```json
{
  "total_dependencies": 7,
  "registry": {"exists": 5, "not_found_public": 1, "unsupported": 1},
  "vulnerable_dependencies": 2,
  "reported_malicious_dependencies": 0,
  "unique_advisories": 9,
  "partial_failures": 0
}
```

The absent name is an explicitly synthetic connectivity probe. A range remained unresolved, a missing exact version was distinguished from package absence, and a local reference was not read. These operational results are not a hallucination/malware accuracy benchmark. [Complete real report](examples/live_scan.json).

## 10. Security measures implemented

No scanned-package installation, uploaded-code execution, arbitrary URL fetching or remote requirement includes. Fixed TLS origins, encoded validated names, blocked redirects, body/time/concurrency/rate budgets, cache bounds, origin/Host/loopback checks, sanitized errors/logs and credential-reference redaction. CSV fields are formula-escaped. Every uncertain/unsupported state remains distinct from verified absence, and no result claims safety merely from registration or an empty advisory list. [Security design](SECURITY_DESIGN.md).

## 11. Known limitations

Direct public npm/PyPI declarations only; no lockfile/transitive/private-registry resolution. Ranges/tags do not establish installed versions. OSV coverage and registry snapshots can change. Heuristics are weak review signals with a small curated name vocabulary. npm fallback can lose release-history metadata; large PyPI metadata currently remains unknown. Marker applicability is not evaluated. Full pip grammar, source-code imports, package payload analysis, learned malware detection and automatic replacement are out of scope.

Reports are memory-only, bounded and local; there is no production authentication, account isolation, persistence or public deployment. No browser/frontend, Supabase schema/policy, formal security audit, trained ML model or scientific accuracy evaluation is claimed.

## 12. Remaining blockers

**No blocker to running the implemented local scanner.** Later authenticated history needs separately authorized Supabase provisioning, credentials kept in protected local/server configuration, verified token handling and ownership tests. A valid ML baseline needs audited reusable labels and leakage-controlled splits under Phase 1. The unresolved IEEE reference and ambiguous third-party repository licensing remain research/reuse limitations; neither blocks this original core implementation.

## 13. Frontend integration instructions

Antigravity can use the generated OpenAPI and [API contract](API_CONTRACT.md) immediately. Call the scan POSTs from an allowed loopback origin, render returned reports directly, and use scan IDs for local downloads. Show independent status fields, partial results, evidence freshness and null scores honestly. Escape all metadata text. Do not create fake login/history screens or populate research metric charts with invented data. Authentication/durable history must be a real later integration.

## 14. Recommended next phase

Build the React interface against the stable local API, then implement authorized Supabase authentication/owned history before shared deployment. In parallel with later UI work, audit the small research datasets and run the prespecified baselines/evaluation; train a lexical model only if the documented validity gate passes. Preserve this working deterministic core regardless of the ML outcome.

No cloud resources were created, no frontend was built, no ML model was trained, and no other project was modified. No Git commit/push or external message was sent.
