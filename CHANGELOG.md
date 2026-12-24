# Changelog

This file records the current application state and notable verified milestones. It is not a substitute for the detailed phase reports, and it does not imply that a GitHub release has been published.

## 0.8.1 — current frontend package version; release not published

The frontend package declares version `0.8.1`. The repository has no matching `v0.8.1` tag or GitHub release as of this documentation review.

### Current application capabilities

- Connects the Vercel-hosted React/Vite frontend to the configured Render FastAPI service through a same-origin `/api` rewrite.
- Supports dependency checks across npm/PyPI registry evidence, exact-version OSV advisories, deterministic review rules, and an explicitly experimental synthetic naming signal.
- Provides manifest, lockfile, source, bounded project, ZIP, and public-repository analysis; scanned package contents are not installed or executed.
- Includes authenticated private reports/history, bounded background jobs, explanatory evidence, and JSON/CSV/CycloneDX exports.
- Keeps the Phase 6 Random Forest active and the Phase 6.1 model as an unpromoted research preview.

### Verification and availability notes

- The prior Phase 12 and 12.1 reports record their own local and integration test results; those tests were not rerun as part of this documentation update.
- On 25 December 2026, the frontend and proxied API process-health endpoint returned HTTP 200. The readiness endpoint returned HTTP 503 because the model check was false; database and worker checks were healthy, while the optional cache was unavailable and the broker check was null. Model-backed/background feature availability is not confirmed.
- This section summarizes the documented application, not a point-by-point diff against an earlier version.

## Repository licensing status (not an application release)

- Added a scope-limited MIT license for the original source-code paths explicitly listed in the root [LICENSE](LICENSE), with the notice `Copyright (c) 2026 Palraj Thevar`. Datasets, trained models, schemas, dependencies, screenshots, research figures, and other excluded contents retain separate terms or are not licensed by that grant; see the [licensing review](docs/LICENSING.md) and [third-party notices](THIRD_PARTY_NOTICES.md).

## Research and implementation milestones

| Milestone | Summary | Record |
| --- | --- | --- |
| Phases 1–5 | Evidence-aware registry/advisory analysis, research audits, private history, and frontend. | [Phase reports](docs/PROJECT_HISTORY.md) |
| Phase 6 | Active synthetic naming Random Forest and model-specific SHAP. | [Technical report](docs/PHASE_6_ML_REPORT.md) |
| Phase 6.1 | Expanded candidate experiment; not promoted after unseen-transformation gate failure. | [Technical report](docs/PHASE_6_1_ML_REPORT.md) |
| Phase 7 | Bounded static project intake and dependency intelligence. | [Phase 7 report](docs/PHASE_7_REPORT.md) |
| Phase 8 / 8.1 | Durable jobs, operations, and deployment profiles. | [Phase 8.1 report](docs/PHASE_8_1_REPORT.md) |
| Phase 9 / 9.1 | Source audits, research previews, and further model evaluation. | [Phase 9.1 report](docs/PHASE_9_1_REPORT.md) |
| Phases 10–12.1 | Integration, interface work, verification, and authentication follow-up. | [Project history](docs/PROJECT_HISTORY.md) |

For source history and full research caveats, see [Project history](docs/PROJECT_HISTORY.md) and [Research reproducibility](docs/RESEARCH_REPRODUCIBILITY.md).
