# Phase 6.1 testing and screenshots

Version 0.6.1 ?4 December 2026. Counts below distinguish unique scenarios, repeated verification and unresolved failures. No skipped live test is reported as a live pass.

| Check | Actual result | Evidence |
|---|---|---|
| Full backend pytest |181 passed,0 failed/skipped;3 opt-in live tests deselected |[JUnit](test-results/phase6-1-backend.xml) |
| Explicit public npm/PyPI/OSV |3 passed,0 failed/skipped |[JUnit](test-results/phase6-1-public-live.xml) |
| Final ML/API targeted verification |42 passed; subset of181, after moving first candidate loading into the bounded worker |[JUnit](test-results/phase6-1-final-ml.xml) |
| Frontend Vitest |41 passed across7 files,0 failed/pending |[JSON](test-results/phase6-1-frontend.json) |
| Browser complete run |42 passed,1 selector assertion failed |[Unmodified raw JSON](test-results/phase6-1-browser.json) |
| Corrected named-scan selector retest |1 passed,0 failed/skipped |[Raw retest](test-results/phase6-1-named-retest.json) |
| Latest result per unique browser scenario |43 verified passes,0 unresolved failures/skips/blocks |[Transparent aggregate](test-results/phase6-1-browser-verified.json) |
| Real Supabase integration |10 outcome groups passed; temporary fixture users deleted, remote count0 |[Record](test-results/phase6-1-live.json) |
| Full backend Ruff |Pass |`python -m ruff check backend` |
| ESLint /production build |Pass; original lazy Three.js >500KB warning remains |`npm run lint`, `npm run build` |
| Dependency/compile checks |Pass; no broken requirements |`pip check`, `compileall` |
| Source/build credential scan |Pass; configured backend secret/current fixture passwords absent |[Record](test-results/phase6-1-secret-check.json) |
| Frozen dataset preparation |Byte-identical checksum |[Record](../research/phase6_1/preparation_reproduction.json) |
| Trusted models/schema/background |Hashes match, ordered feature/vocabulary checks pass, background training-only |artifact_inventory.json and actual loader checks |
| Selected model refit /SHAP |Probability delta0; probability-link error6.66e-16 |[Metadata](../research/phase6_1/model_metadata.json) |

There are **zero unresolved executed-test failures**. The full raw browser report deliberately retains its one failed assertion: multiple valid scans can share a title, and the first test selected by title alone. The corrected test scopes the history row to the unchanged scan ID, then checks its title; the retest passed. The aggregate uses the latest result per unique scenario and explicitly cites both raw reports. It is not represented as a single43-pass full-suite run.

## Regressions found and fixed

An initial browser run found an existing account-menu accessible-name mismatch at tablet/desktop widths: visible My account did not occur in its old accessible label. The label now reads My account menu, and matching test selectors were updated. That first run had loaded stale selectors, so it was interrupted rather than allowing repeated timeouts. The clean subsequent full run passed all accessibility and authentication/password cases. A remaining duplicate-title test-selector failure was corrected and rerun as described above; production history supports duplicate project names with distinct IDs.

The training run disclosed LinearSVC convergence warnings in some dual-solver CV/reduced learning fits. They were not hidden. The selected full fitted classifier converged in212 iterations, refits exactly, and a training-only primal confirmation converged in26?35 iterations/fold at mean CV BA0.6745. Original CV/learning artifacts retain their original measurements; no final-test tuning was performed.

An initial offline SHAP feature-name extraction failed because the custom text transformer lacked get_feature_names_out. Adding that deterministic schema method resolved extraction without retraining or changing weights. Actual calibrated SHAP was then generated, checked against the true sigmoid-linked final function and tested at ordinary/scoped/extreme names. No simulated SHAP value was substituted.

## Coverage

New 21 backend tests cover family/name/previous-benchmark isolation, held-out transformation isolation, all11 deterministic transformations, fold train/validation manifests, training-only TF-IDF vocabulary, identical live/training numeric feature ordering, real calibrated logits and group contributions, extreme/scoped inference, copied caches, hash rejection before deserialization, failed promotion/rollback/fallback, authenticated candidate routes, active-version preservation, immutable named history and formula-safe exports. Original160 backend tests preserve registry/advisory semantics, authentication, persistence, parsing, controls and security boundaries.

The 41 frontend tests include3 new measured-data dashboard/preview/unavailable-state cases; original38 remain. Browser 43 unique cases comprise18 full responsive/interaction cases (320,360,375,390,414,768,1024,1440,1920px ?light/dark),3 accessibility/keyboard/graphics-fallback cases,5 authentication/history/password/viewport cases,4 research cases,6 original stored-SHAP/API cases,6 candidate complete-function SHAP cases and1 named private-history case. Edge runs serially against actual local API responses and reserved-domain Supabase accounts.

Real integration checks cover unconfirmed-login rejection, confirmed login, all four scan modes, owner-only downloads/deletes/history, bidirectional cross-user denial, RLS-backed views, no anonymous access or fabricated insertion, profile/search/statistics, immutable retry, restart persistence and logout. Only two generated fixture accounts and cascading reports were deleted. No confirmation/reset email was sent; email delivery is **not tested**, not counted as a pass. Automated accessibility checks are not a manual assistive-technology audit.

## Actual screenshots

| View | Mobile390px | Tablet768px | Desktop1440px |
|---|---|---|---|
| Individual candidate SHAP, dark |[Image](test-results/phase6-1-individual-390-dark.png) |[Image](test-results/phase6-1-individual-768-dark.png) |[Image](test-results/phase6-1-individual-1440-dark.png) |
| Individual candidate SHAP, light |[Image](test-results/phase6-1-individual-390-light.png) |[Image](test-results/phase6-1-individual-768-light.png) |[Image](test-results/phase6-1-individual-1440-light.png) |
| Research comparison, dark |[Image](test-results/phase6-1-dashboard-390-dark.png) |[Image](test-results/phase6-1-dashboard-768-dark.png) |[Image](test-results/phase6-1-dashboard-1440-dark.png) |
| Research comparison, light |[Image](test-results/phase6-1-dashboard-390-light.png) |[Image](test-results/phase6-1-dashboard-768-light.png) |[Image](test-results/phase6-1-dashboard-1440-light.png) |

Individual screenshots use actual authenticated requests for requests/PyPI and show base, signed factors, log-odds and the final calibrated naming probability. They are a research preview, not evidence of maliciousness or a saved active-v2 scan. Existing stored-report SHAP and Phase 4.1/5/6 screenshot artifacts remain available.

## Limits and reproduction

Promotion fails a **research generalization gate**, not an unresolved software test: unseen-transform BA0.4733 is below0.55. The expanded in-distribution improvement is not real-world security validation. Historical hallucination training remains unsupported by available labels/groups; no independently validated maliciousness model is claimed. No package execution,9.9GB download, paid service or deployment occurred.

Exact commands, dependency pins, cleanup and recovery: [handoff](PHASE_6_1_HANDOFF.md). The final checkpoint integrity record is [here](test-results/phase6-1-checkpoint.json).
