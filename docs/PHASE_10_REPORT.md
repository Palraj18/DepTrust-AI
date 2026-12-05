# Phase 10 completion report

Phase 10 implements the approved local-demonstration scope from checkpoint
`d29e73a`. The existing scanner, active Random Forest, authentication, user data,
infrastructure, and Phase 9/9.1 artifacts were preserved. No model was trained,
promoted, or loaded for scan-time inference; no package or submitted source code
was executed.

## Completed

- Added a read-only `GET /api/v1/ml/phase9-1` aggregate endpoint. It reads only
  six allowlisted JSON artifacts, each capped at 2 MiB; malformed or incomplete
  inputs return an explicit unavailable state. It exposes provenance, cohort
  counts, same-holdout PyPI comparisons, npm results, grouped-CV selection, and
  genuine SHAP aggregates/local contributions. It does not expose package rows
  or load the preview model binaries.
- Integrated those aggregates into Research & Analytics, with explicit active
  `synthetic-naming-v1` Random Forest versus research-preview status, F1/ROC-AUC
  and false-positive rates, cohort and labeling limitations, SHAP attribution
  caveats, and retry/unavailable states.
- Corrected SHAP waterfall wording when feature values were not recorded; this
  is distinct from the chart's combined “Other features” remainder.
- Made the source-example button provide matching Python, JavaScript, or
  TypeScript samples. Added beginner guidance on supported manifests/lockfiles,
  partial dependency coverage, GitHub-source safety boundaries, and unsupported
  inputs.
- Added [`RESEARCH_SOURCE_AUDIT.md`](RESEARCH_SOURCE_AUDIT.md), documenting the
  investigated papers, repositories, datasets, URLs, licenses, recorded counts,
  actual project use, original implementation, and limitations.
- Updated the API contract, generated OpenAPI, README, and research browser
  assertions.

The existing bounded npm/PyPI parsers and registry/OSV workflows were retained,
not replaced. They support the documented `package.json`, `requirements.txt`,
npm lockfile v1-v3, Yarn Classic/Berry, pnpm 6/9, Pipfile, Poetry, uv, and
supported `pyproject.toml` subsets. Parser status remains partial where exact
transitive relationships or source formats are unavailable; unsupported formats
are not guessed or resolved by installing packages.

## Verification

- `pytest backend/tests/test_ml_advanced.py backend/tests/test_project_parsers.py -q`:
  **70 passed**.
- `pytest backend/tests/test_project_parsers.py backend/tests/test_project_integration.py backend/tests/test_project_security.py -q`:
  **89 passed**.
- `pytest backend/tests/test_scans.py backend/tests/test_security_reports.py -q`:
  **55 passed**.
- Focused frontend research, scanner, comparison, and SHAP tests: **23 passed**.
- Ruff, targeted ESLint, Pylance diagnostics for `backend/app/ml/routes.py`, and
  `git diff --check`: passed.
- Vite production build to session storage: passed. Vite reported existing
  large-chunk and module-directive warnings; no repository `dist` output was
  replaced.
- Rebuilt only the Docker backend and frontend with `--no-deps`; no volumes or
  other services were restarted. All seven long-running services are healthy.
  The local frontend, backend OpenAPI, and live `GET /api/v1/ml/phase9-1`
  endpoint returned HTTP 200.
- The actual, unmocked Research & Analytics page displayed the genuine
  9,683-row source cohort, 201-row eligible PyPI holdout, 452-row npm holdout,
  five acquired source files, and selected Static Extra Trees results:
  balanced accuracy 86.51%, F1 82.14%, ROC-AUC 97.43%, and false-positive rate
  1.18%. The separate npm preview's false-positive rate was 86.61%. Genuine
  SHAP reported 24 held-out groups and 30 features. The waterfall rendered its
  top-six and top-ten views, selected-feature details, and corrected
  source-label wording. At 390px and 1440px there was no page-level horizontal
  overflow.
- Live model status remained `synthetic-naming-v1` Random Forest. All 37
  frozen model-file hashes, including the active-model selector, matched the
  pre-build SHA-256 manifest.
- The login page rendered in 457 ms with an enabled sign-in action and no
  browser console errors or failed requests. Using the owner's manually
  authenticated session, one safe `requests` 2.32.3 manual scan completed and
  appeared in private scan history. No package was installed or executed.
- The tracked OpenAPI schema contains both Phase 9 and Phase 9.1 routes.

## Remaining limitations

- Lockfile interpretation is bounded to the supported versions/subsets above;
  some peer, optional, workspace, marker, or platform-specific edges may remain
  partial. No unsupported resolver is implied.
- Registry and OSV observations can change or be unavailable. A missing registry
  record, advisory, or report is not evidence that a package is safe.
- Phase 9.1 labels are source-cohort reported-malicious membership versus
  presumed benign, not verified safety, maliciousness certainty, or AI
  hallucination. The npm preview has a high false-positive rate; neither preview
  is active.
- Only one authenticated manual scan/history flow was exercised live; the
  other scanner formats and project/report workflows were not repeated in this
  Docker verification. The test added one clearly named scan record to the
  signed-in account; existing records and account settings were preserved.
  SMTP remains pending credentials and owner approval.
- No production deployment, enterprise-scale testing, new ecosystem/database,
  or complete 9.9 GB dataset download was performed.

The original Phase 10 checkpoint and archive remain preserved. The follow-up
Docker-verification checkpoint and its CRC/SHA-256-verified recovery archive
are recorded with the Phase 11 handoff and
`.git/deptrust-checkpoints/phase10-docker-verification.integrity.json`.
