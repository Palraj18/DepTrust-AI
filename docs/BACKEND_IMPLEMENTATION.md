# Backend implementation: Phase 2

Implemented 4 December 2026; API/scanner version **0.2.0**. The [Phase 1 methodology](../research/METHODOLOGY.md) remains unchanged. This backend is a working engineering artifact, not a trained AI model or completed research experiment.

## Modules and responsibilities

| Module under `backend/app/` | Responsibility |
|---|---|
| `main.py` | App factory/lifespan, versioned routes, schemas/OpenAPI, sanitized error responses |
| `config.py` | Validated `DEPTRUST_` settings and optional root `.env` loading |
| `models.py` | Strict request models and structured dependency, evidence, advisory, finding and report models |
| `parsers.py` | Bounded package.json, supported requirements.txt and manual declaration parsing; normalization/context-preserving deduplication |
| `upstream.py` | Fixed-origin async HTTP, total attempt deadline, concurrency, transient retries, body budgets and evidence digests |
| `registries.py` | npm/PyPI metadata verification, corroborated absence, exact-version membership and large-npm-document fallback |
| `osv.py` | Exact-version advisory queries, pagination, affected-package filtering, alias groups and reported-malicious provenance |
| `engine.py` | Evidence-to-finding explanations and configurable metadata heuristic index |
| `service.py` | Three strategy modes, admission/rate limits, per-scan deadline, progress retention and summaries |
| `cache.py`, `reports.py` | Count/byte-bounded TTL/LRU caching, ephemeral local reports and formula-safe CSV |
| `middleware.py`, `errors.py` | Loopback/Host/Origin boundary, input byte/time limits, structured logging and error types |
| `interfaces.py` | Unused future authenticated-history and lexical-only baseline protocols |

No third-party repository code was copied. Runtime dependencies are standard maintained packages installed from PyPI with binaries only. The exact tested runtime plus test environment is [locked](../backend/requirements.lock.txt). Direct pins are FastAPI 0.165.1, Uvicorn 0.55.0, HTTPX 0.28.1, Pydantic 2.14.4, pydantic-settings 2.16.4, packaging 26.4 and python-multipart 0.0.34; pytest 9.2.0 is the sole direct test dependency. `pip check` succeeded.

## Parsing decisions

All four npm dependency sections are supported. npm aliases target the real registry name while retaining the declared alias in context. Scoped names remain intact and are URL-segment encoded. Dependency URLs, git/workspace/file/link sources are not followed. Exact npm semver pins are distinguished from ranges/tags/partial versions; no range resolver runs.

Python uses `packaging.Requirement` for distribution identities, extras, markers and specifiers. Requirement comments, continuations and validated sha256/sha384/sha512 hash options are handled. Names normalize case and `-_.` according to packaging rules. A single nonwildcard `==` pin is assessed exactly; `===` is unsupported. Includes, constraints, index options, editable paths and direct URLs become unsupported diagnostics. No import-to-distribution mapping is used for manifest distribution names. Markers remain conditional context without server-platform evaluation.

The implementation is deliberately a supported requirements subset, not pip's complete grammar. Malformed syntax returns an actionable line-level error; unsupported source references are visible result entries. No package installation, code import or requirement-file recursion is attempted. Deduplication merges equal identity/spec/source-kind units and retains all source sections/line contexts; different pins remain separate.

## Evidence collection and classification

Package-level non-existence requires two 404 responses plus a fresh valid control. npm's control uses `react/latest` to avoid a large package document; PyPI uses the pip project JSON. A failed control yields unknown. Absence is scoped to the selected public registry at the evidence time; it cannot establish private-registry state, maliciousness or AI origin.

Version presence is checked against registry version metadata, independently of package existence. Python uses PEP 440 version equality. A large npm package document falls back to its small requested-version endpoint, or latest endpoint to distinguish a missing pin from a missing package. Full release counts/age remain null; the one observed version is not represented as complete history. Incomplete enrichment is marked partial and the heuristic index stays unavailable. Large PyPI documents currently return unknown instead of a similar enrichment fallback.

OSV is queried only with an explicit declared exact version, including historical pins that may no longer be listed. Ordinary ranges and absent versions do not trigger package-wide “affected” claims. Small-manifest queries run in bounded parallel through the common transport; `query_many` provides the same full-advisory batch interface. OSV `querybatch` itself is not used because its ID-only response would require separate hydration requests. Pagination is bounded to 10 pages; repeated tokens, invalid documents and later-page failures retain available matches and expose incomplete coverage.

Advisory aliases are merged transitively, withdrawn records excluded, and affected evidence filtered to the requested ecosystem/name. Severity vectors are returned verbatim; no CVSS scalar is invented. Fixed values come only from source ECOSYSTEM/SEMVER range events; GIT fixed commits are not called fixed versions. A fixed boundary is evidence to review, not a guaranteed compatible upgrade. Malicious classification requires OpenSSF source/provenance evidence; an ID prefix alone is insufficient. A historical malicious finding can coexist with current registry absence.

Each finding has a rule ID, triage priority, factual explanation, evidence sources/digests/timestamps, limitations and recommended action. Findings are independent: registered, missing version, vulnerability, reported malicious, heuristic review and uncertainty can coexist as applicable. An empty advisory response is never described as safe. Caller-declared AI origin is preserved but is not authenticated by the scanner.

## Heuristic scoring rules: `metadata-rules-1`

| Rule | Default contribution | Required evidence / limitation |
|---|---:|---|
| Earliest observed release <30 days ago | 10 | npm creation timestamp or earliest surviving PyPI file upload. Deleted history can make a project appear younger. |
| Exactly one listed release | 5 | Complete registry release-count evidence; a bounded single-version fallback does not qualify. |
| Name at Levenshtein distance one from a curated reference | 15 | Small hard-coded vocabulary; insertion/deletion/substitution only, no popularity-ranking claim. |

Default maximum is **30** and review threshold **20**. `review_recommended` compares the complete index with that threshold. Rules, weights, threshold and recency window are configurable through validated settings. The reference names are visible in `engine.py` and supporting rule evidence: npm react/react-dom/lodash/express/axios/typescript; PyPI requests/numpy/pandas/flask/django/fastapi/scikit-learn.

This is a **metadata-only review index**, not a probability, combined vulnerability score, reputation judgment or trained model. Advisory findings retain their separate priority and are not converted to invented score contributions. If any required input is unavailable, the combined index and review recommendation are null; individual observed contributions remain visible. No weight redistribution, estimated download count or invented maintainer age is used. A complete zero means no selected metadata heuristic fired; it does not clear unresolved version/advisory checks or establish safety.

## Runtime and storage

One shared AsyncClient uses fixed public HTTPS origins, TLS verification, no redirect following and no environment-proxy trust. Per-attempt and scan deadlines bound work. Global network concurrency and scan admission are limited independently. A per-scan decompressed-body byte budget is shared by its child tasks. Completed dependency results survive sibling failures; completed registry evidence survives an overall deadline while OSV is pending. Unfinished child tasks are cancelled and awaited.

Successful raw JSON responses use a count/byte-bounded TTL/LRU cache and preserve original verification timestamps/cache age. HTTP errors and 404s are not cached. Reports use a separate bounded local cache, no disk persistence and no listing endpoint. Their lifetime is at most 30 minutes by default and may be shorter on eviction. There is no multi-process/shared state or authenticated user storage in this phase.

## Research boundaries and future interfaces

`registry_only`, `registry_osv` and `hybrid` are working strategies sharing the same parsers and registry adapter. The first two intentionally disable heuristic scoring; registry-only also disables OSV. Operational counts and smoke-test timings are not accuracy/precision/recall measurements. No training data, labels, scientific metrics, model scores or explanations were fabricated.

`LexicalBaseline.predict_name` accepts ecosystem/name only and has no registry-existence input. It is not instantiated. A later model still needs the Phase 1 provenance and leakage-controlled split gate. `AuthenticatedHistory` requires a verified user ID; it is not connected to a database. Public deployment requires real JWT authentication, owner-authorized persistence, isolation tests and a separate deployment review. No Supabase resource or frontend was created.

Primary API references consulted: [FastAPI testing](https://fastapi.tiangolo.com/tutorial/testing/), [HTTPX ASGI/mock transports](https://www.python-httpx.org/advanced/transports/), [PyPI JSON API](https://docs.pypi.org/api/json/), [npm registry](https://github.com/npm/registry/blob/main/docs/REGISTRY-API.md), [OSV queries](https://google.github.io/osv.dev/post-v1-query/), [OSV data sources and licenses](https://google.github.io/osv.dev/data/). Advisory metadata in recorded examples remains attributed to OSV and its originating sources through source URLs/IDs; it is not an independently discovered vulnerability dataset.
