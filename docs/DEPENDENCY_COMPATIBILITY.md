# Dependency compatibility snapshot

> Phase 6 update (0.6.0): an actual synthetic naming classifier and genuine SHAP are now integrated. Historical hallucination evaluation remains unsupported. See [Phase 6 report](PHASE_6_ML_REPORT.md) and [handoff](PHASE_6_HANDOFF.md); earlier results below retain their original scope.


Verified 4 December 2026 against official documentation and live package registries. **Metadata compatibility is not an installation/integration test or a security clearance.** No packages were installed. See [raw version/engine/peer/wheel evidence](../research/evidence/dependency_compatibility.json). Recheck advisories and resolve exact transitive locks during implementation.

## Installed environment

Windows PowerShell 5.1.26100.9818; Node **22.13.0**, npm **11.4.2**, Git **2.47.1.windows.2**. Project `.venv` runs **CPython 3.11.9**, isolated from system site-packages; only pip **26.3** and setuptools **65.5.0** were listed. The interpreter used for all Python research commands is `.venv\Scripts\python.exe`. [Environment evidence](../research/evidence/environment.json).

## Proposed core Python dependencies

| Package | Candidate exact version | Registry Python requirement | Role / decision |
|---|---|---|---|
| [FastAPI](https://pypi.org/pypi/fastapi/0.165.1/json) | 0.165.1 | ≥3.11 | HTTP API; compatible declared floor |
| [Uvicorn](https://pypi.org/pypi/uvicorn/0.55.0/json) | 0.55.0 | ≥3.11 | ASGI server; start without `standard` extras |
| [httpx](https://pypi.org/pypi/httpx/0.28.1/json) | 0.28.1 | ≥3.8 | Async registry/OSV/Auth/Data API requests; conservative shared choice |
| [Pydantic](https://pypi.org/pypi/pydantic/2.14.4/json) | 2.14.4 | ≥3.10 | Request/result validation; pydantic-core 2.50.5 metadata inspected separately |
| [pydantic-settings](https://pypi.org/pypi/pydantic-settings/2.16.4/json) | 2.16.4 | ≥3.11 | Validated server configuration |
| [packaging](https://pypi.org/pypi/packaging/26.4/json) | 26.4 | ≥3.10 | Requirement/name/version syntax; not a pip resolver |
| [python-multipart](https://pypi.org/pypi/python-multipart/0.0.34/json) | 0.0.34 | ≥3.11 | Required if accepting form uploads |
| [PyJWT](https://pypi.org/pypi/PyJWT/2.15.1/json) | 2.15.1 | ≥3.9 | JWT validation; asymmetric verification needs crypto support, whose resolved wheels must be checked |
| [pytest](https://pypi.org/pypi/pytest/9.2.0/json) | 9.2.0 | ≥3.10 | Development tests for parser, adapters, security and evidence logic |

Current httpx latest is **0.29.0**. The inspected **supabase 2.34.1** Python SDK requires `httpx>=0.26,<0.29`, so blindly combining latest versions conflicts. The chosen 0.28.1 avoids that constraint if the SDK is later needed. The MVP can use httpx directly instead. Universal Python wheels exist for the core packages listed; transitive native dependencies still need resolution and smoke tests.

Do not add PyTorch, transformers, LangChain, LangGraph, SHAP, pandas or a vector database to the API environment by default. Python's stdlib handles JSON, CSV, hashing and timing.

## Optional research dependencies

| Package | Inspected latest | Python 3.11 choice | Decision |
|---|---|---|---|
| [scikit-learn](https://pypi.org/pypi/scikit-learn/1.9.1/json) | 1.9.1, requires ≥3.11 | 1.9.1; cp311 Windows x64 wheel verified | Add only after the label gate; logistic regression is sufficient to start |
| [NumPy](https://pypi.org/pypi/numpy/2.4.6/json) | 2.5.5, requires ≥3.12 | 2.4.6, requires ≥3.11; cp311 Windows x64 wheel verified | Compatible candidate for optional ML |
| [SciPy](https://pypi.org/pypi/scipy/1.17.1/json) | 1.18.1, requires ≥3.12 | 1.17.1, requires ≥3.11; cp311 Windows x64 wheel verified | Declares NumPy ≥1.26.4,<2.7; permits the candidate NumPy |
| [SHAP](https://pypi.org/pypi/shap/0.51.0/json) | 0.54.1, requires ≥3.12 | 0.51.0, requires ≥3.11; cp311 Windows x64 wheel verified | Defer. Has additional dependencies including numba/llvmlite; a full compatible lock was not established |

The scikit-learn/NumPy/SciPy declared requirements are consistent at this level, but no runtime ABI/import/training check has run. An `abi3` wheel starting at cp312 does **not** support Python 3.11. A resolver may select older compatible releases automatically; lock explicit tested versions so another machine gets the same environment. SHAP adds no value to a rules-only explanation engine.

## Frontend / Node compatibility

| Package | Candidate version | Declared support checked | Decision |
|---|---|---|---|
| react / react-dom | 19.3.1 / 19.3.1 | react-dom peers on React ^19.3.1 | Keep versions aligned |
| vite | 8.4.1 | Node ^20.19.0 or ≥22.12.0 | Installed 22.13.0 meets the engine floor |
| @vitejs/plugin-react | 6.3.1 | Same Node floor; Vite ^8.0.0 peer | Matches candidate Vite; check optional peers during resolution |
| tailwindcss / @tailwindcss/vite | 4.3.5 / 4.3.5 | Vite plugin accepts ^5.2,^6,^7,^8 | Use current Tailwind 4 Vite integration, not old Tailwind 3 setup commands |
| shadcn CLI | 4.24.0 | Node ≥20.18.1 | JavaScript components supported; set `tsx:false`; generate only needed components |
| recharts | 3.11.3 | Node ≥18; React/ReactDOM/React-is peers support 19 | Pair with react-is 19.3.1; charts after real metrics exist |
| @supabase/supabase-js | 2.120.0 | Node ≥22 | Installed Node meets floor; exact pin and lock |
| semver | 7.8.6 | Node ≥10 | Optional future npm resolver/reference tooling; not needed for a range-unresolved MVP |

Registry evidence is linked per version in the [JSON snapshot](../research/evidence/dependency_compatibility.json). Official guidance: [Vite Node floor](https://vite.dev/guide/), [Tailwind Vite setup](https://tailwindcss.com/docs/installation/using-vite), [shadcn Vite setup](https://ui.shadcn.com/docs/installation/vite), [JavaScript support](https://ui.shadcn.com/docs/javascript), [Supabase Node support change](https://supabase.com/changelog/45715-deprecation-notice-dropping-support-for-node-js-20).

No npm package engine was declared for some packages; that is an absence of a constraint, not proof of complete compatibility. Transitive native tooling, browser behavior and component generation remain untested. npm latest **12.2.3** requires a newer Node patch than 22.13.0; keep installed npm 11.4.2 rather than upgrading blindly. The local toolchain was not changed.

## Installation discipline for the next phase

Create and review small direct dependency manifests first; resolve within this workspace only. Use `.\.venv\Scripts\python.exe -m pip` explicitly, never system pip. Prefer binary wheels for compiled trusted dependencies; do not silently build unfamiliar source distributions. Inspect frontend lifecycle requirements, pin versions, and commit lockfiles. Run import/API and frontend build smoke tests after actual installation, followed by the focused security/parser tests. These commands are future steps, not Phase 1 checks already performed.
