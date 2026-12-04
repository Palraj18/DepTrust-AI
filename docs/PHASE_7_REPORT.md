# Phase 7 completion report

**Version 0.7.0 — 4 December 2026.** Phase 7's feasible local development scope is implemented and verified. No application was deployed, no model was retrained/promoted, and no paid service or large corpus was acquired.

## Completed behavior

The original four modes, real Supabase authentication, private immutable history, owner-controlled exports/deletion, research dashboard and Phase 6/6.1 model decisions remain intact. Advanced scanner options add source paste, individual/multiple uploads, manifests/lockfiles, secure ZIP and public GitHub snapshots. JS/JSX/MJS/CJS, TS/TSX/MTS/CTS and Python are parsed structurally. Local/built-in/type-only/ambiguous/dynamic imports remain distinct, with file/line evidence.

Normalized evidenced graphs retain exact package instances, roles, workspace links, shared/transitive relationships, cycles and root paths. Multiple manifest roots identify monorepo coverage; no relationship is invented between otherwise independent nested projects. React Flow adds bounded expansion, search, filters, selected paths, details, zoom/pan/fit and an accessible table. Similar candidates are rechecked in their own registry. Upgrade candidates come from actual fixed boundaries, are checked in the registry and OSV, and include compatibility/major-version/path evidence. Conflict analysis distinguishes supported mismatches from conditional concerns and multiple-version information.

Results/history add authenticated CycloneDX 1.6 downloads and two-owned-report comparison. New project modes run the frozen active naming model with genuine SHAP generated only on demand. The initial-login token-validation/navigation race was fixed without removing server authorization. Technical implementation details and precise subsets are in [architecture](PHASE_7_SCANNING_ARCHITECTURE.md) and [supported formats](PHASE_7_SUPPORTED_FORMATS.md).

## Actual examples and observations

| Example | Observed result | Evidence |
|---|---|---|
| Python source | requests/Pillow inferred from curated/manifest-aware mappings; os excluded; unknown distribution unresolved; no installed version invented | [Source report](../research/phase7/source-report.json) |
| ZIP | Supported lock/source files scanned, `.env` ignored, actual graph retained and report saved | [ZIP report](../research/phase7/zip-report.json) |
| Public GitHub | pypa/sampleproject commit `621e4974ca25ce531773def586ba3ed8e736b3fc`; 6 supported files, 3 dependency identities; 1 unresolved import, explicitly partial | [Snapshot report](../research/phase7/github-report.json) |
| Transitive path | express 4.17.1 → body-parser 1.19.0 → qs 6.7.0; qs depth 3; matching advisories recorded | [Current report](../research/phase7/transitive-current-report.json), [npm relationship provenance](../research/phase7/transitive-provenance.json) |
| Fixed-boundary comparison | express 5.0.0 and body-parser 2.4.0 existed and had no matching known advisories at observation time; other checked boundaries still matched advisories | [Upgrade evidence](../research/phase7/transitive-current-report.json) |
| Similarity | `reqct` produced a currently verified `react` candidate; original dependency preserved, no automatic replacement/maliciousness claim | [Similarity report](../research/phase7/similarity-report.json) |
| Conflict | Controlled lodash declaration `^3.0.0` with locked 4.17.21 produced a confirmed constraint mismatch | [Conflict report](../research/phase7/conflict-report.json) |
| Live OSV batch | 8 exact membership results with actual batch/hydration evidence; 40 deduplicated advisories across these deliberately old examples | [Batch report](../research/phase7/live-batch-report.json) |
| Comparison | Source versus transitive snapshots: 3 added, 2 removed, 0 updated identities; separate evidence/graph changes | [Comparison JSON](../research/phase7/comparison.json) |
| Genuine individual SHAP | Active `synthetic-naming-v1`; recorded additivity error about 8.38e-10; saved original report unchanged | [SHAP output](../research/phase7/individual-shap.json) |
| Validated SBOM | Official local CycloneDX schema validation for source, ZIP, GitHub, transitive and legacy inventory paths | [Transitive SBOM](../research/phase7/transitive-current.cdx.json), [GitHub SBOM](../research/phase7/github.cdx.json) |

The transitive example is a **controlled partial lock excerpt** with edges checked against official npm metadata; omitted package relationships are not claimed complete. Upgrade checks cap at six: not every package/fixed boundary was checked. The live batch report is correctly partial because React's bounded registry metadata was incomplete, despite successful exact OSV results. No matching known advisory is a time-specific observation, not a safety guarantee.

## Performance

Three repetitions of cold-cache controlled full-pipeline scans used actual isolated parsing, graph computation and active-model inference, with synthetic zero-delay upstreams and in-memory persistence. Median wall time: **3 components 773.06 ms; 40 components 957.34 ms; 100 components 1,254.30 ms**. SHAP was not eagerly computed. These are not live-network or production-throughput claims. [All repetitions and method](../research/phase7/pipeline-performance.json).

Separate isolated-parser runs measured 3/40/100 source files, with all repetitions recorded and Windows memory enforcement true. Live ASGI/Supabase examples measured about 3.03 seconds for source, 5.53 seconds for the first transitive example, and 6.26 seconds for public GitHub including fetch/persistence. These single network observations vary with cache and service conditions. [Parser timings](../research/phase7/parser-performance.json), [live outcomes](../research/phase7/live-results.json).

## Verification and security

- Backend: **270 passed**, 0 failed/skipped; 3 opt-in live tests deselected in that run. Explicit public-live run: **3 passed**.
- Frontend: **51 passed**, 0 failed/pending. Browser: **43 existing + 8 new = 51 passed**, 0 unresolved failures/skips/flaky scenarios in final runs.
- Original real Supabase suite: 10 outcome groups passed; advanced live suite: 5 groups passed. New owner-only graph/SBOM/comparison/SHAP tests passed. Both temporary reserved-domain accounts were deleted and verified absent; real users were untouched.
- Ruff, ESLint, production build, compileall and pip check passed. npm audit reported 0 vulnerabilities. Private credentials/fixture passwords were absent from reviewed source and production build.
- Targeted ZIP/SSRF/parser/resource/XSS/IDOR/output regression tests passed. Database inspection retained RLS and backend-only writes. Advisors returned one existing warning: leaked-password protection disabled.

See [exact test evidence and earlier corrected attempts](PHASE_7_TESTING.md) and [security details](PHASE_7_SECURITY_TESTING.md). The build retains a lazy Three.js chunk-size warning and an upstream React compiler directive warning; both are disclosed, with browser verification passing.

## Dependencies, files and migration

Added runtime libraries: tree-sitter 0.27.0, tree-sitter-javascript 0.25.0, tree-sitter-typescript 0.23.2, NetworkX 3.6.1, PyYAML 6.0.4, semantic-version 2.10.0, packageurl-python 0.17.6 and jsonschema 4.26.0. NetworkX 3.7 requires a newer Python, so the compatible version preserves the Python 3.11 model environment. Frontend adds @xyflow/react 13.0.3. Existing ML dependencies remain unchanged. Direct/full lock files, [dependency review](../research/phase7/dependency_review.json) and [third-party provenance](../research/phase7/third-party-provenance.json) record versions/licenses/schema hashes.

Main changes are under `backend/app/project`, shared scanner/advisory/resource integration, frontend scanner/results/history/auth components, tests, small Phase 7 evidence and documentation. [Changed-file inventory](../research/phase7/changed-files.json) covers the delta from the Phase 6.1 Git checkpoint.

Migration `20261204121358_phase7_project_reports.sql` was applied and tracked remotely for `kwkyzvpiuqieoyxiinxe`. It only expands the source-type constraint. Existing reports/RLS/grants/trusted writes are preserved. No reset or public deployment occurred.

## ML status and limits

**Active: Phase 6 Random Forest, `synthetic-naming-v1`.** Phase 6.1's calibrated Linear SVM remains a research preview. Twenty-five frozen model/data files match the pre-Phase-7 checkpoint byte-for-byte. No new ML training or research accuracy result is claimed.

Static analysis cannot establish runtime reachability, installed versions from imports, universal Python import providers, complete package-manager resolution or undisclosed vulnerabilities. Lock support is a documented subset, including conservative handling of environments/extras, exotic Yarn/pnpm locators and ambiguous instances. Input/network/verification/render limits can produce explicit partial results. Processing is synchronous; no server cancellation/background job guarantee is implemented. Public GitHub quota and transient registry/Auth/storage failures remain external constraints. Confirmation/reset email delivery was not exercised with reserved-domain fixtures.

Next work should prioritize durable bounded jobs/cancellation, additional official lockfile fixture coverage and explicit environment selection. Preserve the current ML promotion gate and add new independent evidence before considering a new model. Startup, recovery and screenshots are in [handoff](PHASE_7_HANDOFF.md).
