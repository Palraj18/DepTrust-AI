# Phase 6 final verification record

Executed 4 December 2026 against version0.6.0. Final runs have **zero failed, zero skipped and zero blocked executed tests**. The default backend run deselects3 opt-in public-service checks; all3 passed when explicitly enabled. These are engineering checks, not statistical evidence of model effectiveness.

| Check | Final result | Evidence |
|---|---|---|
| Backend pytest |160 passed,0 failed,0 skipped;3 deselected |[JUnit](test-results/phase6-backend.xml) |
| Public npm/PyPI/OSV |3 passed,0 failed,0 skipped |[JUnit](test-results/phase6-public-live.xml) |
| Frontend Vitest |38 passed across6 files;0 failed/skipped |[JSON](test-results/phase6-frontend.json) |
| Full Edge browser regression |36 passed;0 failed/skipped/flaky |[JSON](test-results/phase6-browser-regression.json) |
| Final ML rendering/SHAP rerun |6 passed;0 failed/skipped; subset of the36 unique cases |[JSON](test-results/phase6-ml-browser.json) |
| Live Supabase two-account integration |10 outcome groups passed; temporary accounts deleted, remote count0 |[Record](test-results/phase6-live.json) |
| Full-backend Ruff |Pass: `python -m ruff check backend` |Final console execution |
| ESLint |Pass |`npm run lint` |
| Vite production build |Pass; existing lazy Three.js chunk warning remains |`npm run build` |
| Python dependencies / compile |Pass: no broken requirements; compileall pass |`pip check`, `compileall` |
| Configured-secret/password scan |Pass; no actual configured backend secret or fixture passwords in source/docs/build |[Record](test-results/phase6-secret-check.json) |
| Frozen data preparation |Exact SHA-256 reproduction |[Record](../research/phase6/preparation_reproduction.json) |
| Selected-model refit |Maximum probability delta0 |[Metadata](../research/phase6/model_metadata.json) |
| SHAP additivity |Max holdout error2.654783615e-9; live consistency tests pass |[Actual values](../research/phase6/shap_global.json) |

The36 unique browser cases comprise18 full-page responsive/interaction cases at320,360,375,390,414,768,1024,1440,1920px in light/dark;3 automated accessibility/keyboard/graphics-fallback cases;5 authentication/history/password/viewport cases;4 research cases; and6 actual ML/API/stored-SHAP cases at390/768/1440px in both themes. Playwright uses Edge, serial workers, live reserved-domain accounts and real local API responses. The final6-case rerun verifies the improved waterfall scale and refreshed viewport screenshots. Automated accessibility checks do not replace a manual assistive-technology audit.

The first ML browser run found6 accessibility failures from custom accessible labels that did not contain the visible factor text. The custom labels were removed in favor of native visible names. All6 passed afterward and again after the final chart update. An initial SHAP import warning under warnings-as-errors was resolved with an exact-message/category import-only compatibility filter; broad warning suppression was not introduced. Full-backend Ruff initially found legacy import/style issues; safe import/unused/timezone cleanups and explicitly justified boundary/scope exceptions resolved them. The final full backend rerun passed.

## Coverage and limitations

New ML tests validate no family/name/anchor leakage, generator/extractor determinism, rejection of invalid identities, hash verification before deserialization, real positive-class probabilities and SHAP sums, immutable cache copies, feature-range abstention, training-only background, reproducible fitting, authenticated routes/extra-field rejection, capacity rejection, confirmed malicious+vulnerability evidence preservation, hybrid-only assessments, stored original SHAP and CSV exports.

The live Supabase run verifies four scan modes, owner-only history/exports/deletes, cross-account read/download/delete denial, RLS-backed views, no anonymous access or fabricated insertion, profile/search/statistics, immutable save retry, persistence across app restart and logout. Account fixtures were administratively confirmed; no registration-confirmation/reset email was sent. Real email delivery is **not tested**, not counted as a pass. Issued access tokens may outlive refresh-session logout; existing verification behavior remains documented. Only generated fixture users and cascading reports were removed; unrelated user data was not deleted.

Historical hallucination training remains blocked by unsuitable labels/groups. A separate actual synthetic experiment is complete; its held-out metrics are not validated malware/hallucination performance. No9.9GB dataset download, package execution, paid service or deployment was performed.

## Screenshots

| View | Mobile | Tablet | Desktop |
|---|---|---|---|
| Real SHAP, dark |[390px](test-results/phase6-shap-390-dark.png) |[768px](test-results/phase6-shap-768-dark.png) |[1440px](test-results/phase6-shap-1440-dark.png) |
| Real SHAP, light |[390px](test-results/phase6-shap-390-light.png) |[768px](test-results/phase6-shap-768-light.png) |[1440px](test-results/phase6-shap-1440-light.png) |
| Model dashboard, dark |[390px](test-results/phase6-models-390-dark.png) |[768px](test-results/phase6-models-768-dark.png) |[1440px](test-results/phase6-models-1440-dark.png) |
| Model dashboard, light |[390px](test-results/phase6-models-390-light.png) |[768px](test-results/phase6-models-768-light.png) |[1440px](test-results/phase6-models-1440-light.png) |

The viewport SHAP screenshot shows the actual drawer with independently confirmed vulnerability evidence above the uncertain naming score. Its content scrolls within the drawer. Research screenshots capture the complete page; horizontally scrollable comparison tables preserve readable columns on small screens. Existing Phase4.1 and Phase5 responsive screenshots/reports remain in the repository.

Exact commands, dependency pins, fixture setup/cleanup, checkpoint restoration and application startup: [handoff](PHASE_6_HANDOFF.md).
