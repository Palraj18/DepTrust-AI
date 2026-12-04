# Phase 2 testing report

Executed **4 December 2026, Asia/Calcutta**, using only the root project's `.venv\Scripts\python.exe` (Python 3.11.9). All results below are implementation verification, not scientific detection accuracy, reproduced paper results or a malware benchmark.

## Deterministic automated suite

Command:

```powershell
.\.venv\Scripts\python.exe -m pytest -q --junitxml=docs/test-results/unit.xml
```

**104 passed, 3 live tests deselected; zero failures/errors.** Pytest reported **1.66 seconds** in the final recorded run. [JUnit evidence](test-results/unit.xml).

The suite uses HTTPX MockTransport and explicitly managed ASGI lifespan/transport. No test uses arbitrary real registries by default. Synthetic registry documents, advisories and faults are labeled test fixtures and are not training/evaluation labels. The harness avoids Starlette 1.10's deprecated HTTPX TestClient integration without installing another HTTP client.

Coverage includes:

- npm/PyPI manual input, scoped names, normalization, aliases, all npm dependency sections, exact pins/ranges/missing versions.
- Python extras, markers, comments, continuations, validated hash options, malformed/empty/duplicate-key JSON and invalid requirements syntax.
- Unsupported URL/VCS/local/include references and credential redaction without network access.
- Context-preserving deduplication, declaration count/line limits, oversized request/manifest/upload and invalid UTF-8 handling.
- Corroborated missing packages, failed controls, missing versions, timeout, 429, 503, redirect, malformed response and unknown classification.
- Exact-version advisory matching, affected-package filtering, withdrawn advisories, transitive alias grouping, pagination and retained matches on later-page failure.
- Reported-malicious provenance, including simultaneous public absence and historical reported-malicious evidence.
- Configurable scoring, missing age/history, no-file releases, evidence/explanation contents and baseline strategy boundaries.
- JSON/CSV report round trips, scoped-name/formula escaping, report expiry/eviction, TTL/LRU byte bounds, cache freshness and disabled caching.
- Retry behavior/Retry-After, upstream byte budgets, global concurrency, admission/rate limits and scan-deadline preservation of completed registry facts.
- Fixed-origin rejection, loopback peer/Host/Origin/CORS checks, security headers and sanitized validation errors.
- Large npm metadata fallback for an existing pin, a missing pin and an unversioned dependency.

## Opt-in live integration tests

Command:

```powershell
.\.venv\Scripts\python.exe -m pytest -m live backend/tests/test_live.py -q -s --junitxml=docs/test-results/live.xml
```

**3 passed, zero failures/errors; 4.48 seconds** in the final recorded run. These tests exercise the real application through ASGI and real public registry/OSV requests, including JSON report retrieval. [JUnit evidence](test-results/live.xml).

| Real package/version queried | Registry / exact version | Alias-deduplicated matching advisories in that run | Single scan duration |
|---|---|---:|---:|
| npm `lodash@4.17.20` | exists / exists | 4 | 1,249.389 ms |
| PyPI `requests==2.19.1` | exists / exists | 5 | 720.676 ms |
| npm `@types/is-number@3.0.0` | exists / exists | 0 | 1,267.973 ms |

Zero advisories for the third query is not a safety verdict. Advisory contents may change. These one-off durations are observations, not a p50/p95 benchmark or representative latency claim.

## Running-server end-to-end checks

The application was started with the documented Uvicorn command on loopback. The [smoke script](../backend/scripts/smoke.py) exercises an actual TCP connection to `http://127.0.0.1:8000`, public upstream metadata, response serialization, local report retention and both export formats:

```powershell
.\.venv\Scripts\python.exe -m backend.scripts.smoke
```

Verified health, Swagger HTML, generated OpenAPI/error schemas, a mixed manual scan, JSON report retrieval/download, CSV download, a React package.json scan, and a requirements.txt multipart upload. [Actual check outcomes and timings](examples/live_integration_summary.json), [real mixed scan](examples/live_scan.json), [generated OpenAPI](openapi.json).

The mixed scan contained seven assessment units: five registered, one corroborated absent synthetic probe, and one unsupported local reference. It found two dependency units with ordinary advisory matches, kept a range unresolved and distinguished a nonexistent version from a missing package. The deliberately missing name is a service-control fixture; it is not an observed AI hallucination or research test label.

The React scan recovered package/version existence through a bounded version endpoint because the full npm document exceeded the response cap. Incomplete age/release-history enrichment correctly remained partial and its heuristic index unavailable. The upload reused valid cached upstream evidence and retained the original verification timestamps.

## Issues discovered and corrected

1. **Starlette test harness compatibility:** strict warnings exposed the deprecated HTTPX TestClient path. Replaced it with an explicit ASGI/lifespan harness using the installed HTTPX dependency.
2. **Large real npm documents:** a live React scan and absence control initially became unknown at the response cap. Added a small exact/latest version-endpoint fallback and switched the control to `react/latest`; retained the cap and marked missing enrichment, with regression tests.
3. **Early parser limits:** enforced the declaration ceiling while reading manifests and added an 8 KiB requirement-line limit so parsing does not create a large number of models before rejection.
4. **Partial evidence preservation:** an overall scan deadline while OSV is pending retains already completed registry facts rather than discarding them.
5. **Unsupported arbitrary-equality redaction:** Python `===` can contain URL-shaped credential text. Unsupported specifiers now receive the same redaction as unsupported direct URLs; a regression case verifies this.

The initial failed attempts were corrected; only successful final artifacts are the recorded example. No data was edited to manufacture a successful scan.

## Additional checks and unverified boundaries

`pip check`: **No broken requirements found.** `compileall -q backend`: passed. The final lock contains 26 runtime/transitive/test package pins. JSON evidence, OpenAPI, documentation links and ignore rules were checked locally.

No React UI was built, and no browser console/asset-rendering test was performed. Swagger HTML availability was verified over HTTP; its CDN assets were not browser-verified. No database, authentication, cross-user RLS policy, deployment, penetration test, formal dependency security audit, ML training or scientific evaluation was performed. Future accuracy/precision/recall/F1, FPR/FNR and p50/p95 values remain **not evaluated**.
