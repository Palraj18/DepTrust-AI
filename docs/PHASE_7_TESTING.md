# Phase 7 verification evidence

Final results for version 0.7.0. Repeated attempts are not counted as additional unique passes.

| Check | Final result | Artifact |
|---|---|---|
| Backend full suite | 270 passed; 0 failed/skipped; 3 explicit-live cases deselected | [JUnit](test-results/phase7-backend.xml) |
| Explicit npm/PyPI/OSV smoke | 3 passed; 0 failed/skipped | [JUnit](test-results/phase7-public-live.xml) |
| Frontend units/integration | 51 passed in 8 files; 0 failed/pending | [Vitest JSON](test-results/phase7-frontend.json) |
| Existing browser scenarios | 43 passed; 0 failed/skipped/flaky | [Playwright JSON](test-results/phase7-regression-browser.json) |
| New project browser scenarios | 8 passed; 0 failed/skipped/flaky | [Playwright JSON](test-results/phase7-project-browser-final.json) |
| Real original Auth/RLS/scans | 10 outcome groups passed | [Live JSON](test-results/phase7-live.json) |
| Advanced live project cases | 5 outcome groups passed; source, transitive, ZIP, GitHub and owner isolation/export/SHAP | [Live JSON](../research/phase7/live-results.json) |
| Temporary-account cleanup | 2 removed, 2 remote 404 confirmations, local fixture absent | [Cleanup evidence](test-results/phase7-cleanup.json) |
| Private credential scan | Source and build passed | [Evidence](test-results/phase7-secret-check.json) |
| Dependency audit | npm 0 vulnerabilities; pip check no broken requirements | [npm JSON](test-results/phase7-npm-audit.json) |
| Ruff / ESLint / build / compile | Passed | Commands below; build warnings disclosed in report |

New backend tests exercise structural extraction across all nine source extensions, mappings/local exclusion/shadowing, supported lock formats, malformed data, exact constraints, cycles/workspaces/monorepos, hard resource limits, URL redaction, ZIP and SSRF, actual shared pipeline behavior, OSV batching/fallback, upgrades, validated SBOMs and cross-owner denial. Auth frontend tests specifically cover pending-token single-flight validation, duplicate SDK events, stale-token 401 responses and blocking private requests before readiness.

New browser cases exercise actual source requests, graph/table filters and node details, collapse/expand, genuine lazy SHAP, coverage, manifest/lock paste, multiple uploads, ZIP, SBOM download, history comparison/filtering and a real public GitHub commit snapshot. Six theme/viewport combinations (390/768/1440, light/dark) include overflow and axe checks, with no violations. Existing responsive scenarios cover 320–1920 pixels.

## Corrected failures and limitations

Early parser tests exposed the ineffective Tree-sitter byte-string progress callback and Windows ZIP normalization issue; both were fixed and are covered by passing tests. Integration assertions were corrected to recognize legitimate SBOM project/application components and typed input-limit errors. An early browser attempt used an overly short 10-second response wait and observed a temporary Auth 503. A later attempt exposed Windows URL percent-encoding in the test fixture path; `fileURLToPath` fixed it. Final runs pass without retries. Earlier raw [browser attempt](test-results/phase7-project-browser.json) and [file-path attempt](test-results/phase7-project-final-flows.json) remain available; their failures are not hidden or counted as passes.

All public/live data is time-specific. Tests do not prove undisclosed-vulnerability absence, email delivery, distributed production throughput or compatibility on every OS. The security advisor's pre-existing leaked-password warning remains explicit. Source bodies are not retained, but relative paths, hashes and normalized import observations are intentionally report evidence.

## Re-run commands

From repository root, using the existing environment:

```powershell
.\.venv\Scripts\python.exe -m pytest backend/tests -q
.\.venv\Scripts\python.exe -m pytest -m live backend/tests/test_live.py -q
.\.venv\Scripts\python.exe -m ruff check backend
.\.venv\Scripts\python.exe -m compileall -q backend
.\.venv\Scripts\python.exe -m pip check
cd frontend
npm run lint
npm test
npm run build
```

Live browser scenarios require the running backend/frontend and the explicitly generated two-account fixture. They are deliberately opt-in and will skip after cleanup rather than use a real user's credentials. See [handoff](PHASE_7_HANDOFF.md) for fixture lifecycle, output paths and recovery.

## Screenshots

- [Scanner](test-results/phase7-scanner.png)
- [Desktop light graph](test-results/phase7-graph-1440-light.png), [desktop dark graph](test-results/phase7-graph-1440-dark.png)
- [Mobile dark results](test-results/phase7-project-390-dark.png), [tablet light results](test-results/phase7-project-768-light.png)
- [Individual SHAP](test-results/phase7-shap-light.png)
- [Comparison](test-results/phase7-comparison.png), [GitHub coverage](test-results/phase7-github.png)

All six graph/result theme/viewport images are retained. Existing-suite screenshots use `phase7-regression-` prefixes, preserving prior-phase screenshots.
