# Phase 5 testing and verification

Tests were executed in the existing project Python 3.11 environment and the React/Vite workspace. Mocked, live and experimental studies are distinct.

| Check | Actual outcome | Evidence |
|---|---|---|
| Full backend default suite | **139 passed, 3 live deselected** | [JUnit](test-results/phase5-backend.xml) |
| Public npm/PyPI/OSV integration | **3 passed** | [JUnit](test-results/phase5-public-live.xml); Auth/storage are test fixtures |
| Frontend unit/component suite | **33 passed across 5 files** | Vitest; mocked SDK/API and actual research artifact fixtures |
| Lint | **Passed, no diagnostics** | ESLint includes JSX, research and browser tests |
| Production build | **Passed** | Vite; existing nonfatal lazy Three >500 kB warning remains |
| Width/theme regression | **18 passed** | [Final Phase 5 matrix](test-results/phase5-responsive.json) |
| Automated accessibility/touch/fallback | **3 passed** | [Browser report](test-results/phase5-accessibility-browser.json); zero axe A/AA violations in 11 pages per theme |
| Research page and expanded metrics | **4 passed** | [Research browser report](test-results/phase5-research-browser.json); 390/1440px, both themes |
| Auth/history/password browser regression | **5 passed** | [Report](test-results/phase5-auth-browser.json) |
| Controlled experiment | **36/36 checks** | [Raw results](../research/results/controlled_evaluation.json); explicitly synthetic |
| Python compile / dependency consistency | **Passed** | compileall and pip check |

The final viewport matrix covers 320, 360, 375, 390, 414, 768, 1024, 1440 and 1920px, each light/dark. It exercises public auth/recovery/help/research, authenticated dashboard, all four scanner forms, history, account, settings, reports, populated findings/drawers, explainability and vulnerabilities. It checks horizontal document overflow, runtime errors, long-email menu bounds, menu Escape/focus and mobile navigation. Wide research tables retain readable columns and scroll locally instead of shrinking words to single letters.

The four research cases also check keyboard focus of horizontally scrolling table regions and run axe on expanded metric/provenance content at both widths and themes. No violations were found.

The research browser tests compare the API scope and actual controls count, inspect chart loading and unavailable ML copy, open full metrics/scaling tables, test overflow and capture screenshots. Screenshot evidence: [mobile light](test-results/phase5-research-390-light.png), [mobile dark](test-results/phase5-research-390-dark.png), [desktop light](test-results/phase5-research-1440-light.png), [desktop dark](test-results/phase5-research-1440-dark.png).

## New integrity and security tests

Seventeen new backend cases cover hand-calculated selective/operational metrics, undefined denominators, percentile interpolation, bounded deterministic name features, invalid feature inputs, canonical-label conflicts, shared-prompt leakage, controlled ablations, fixed-path artifact access, invalid/missing JSON fallback, refusal to read model binaries, public aggregate redaction, continued private-history authentication, recomputation of recorded metrics from the raw ledger, and independent confirmation of manual case annotations against frozen source ranges. No test claims to load a fitted model: there is none.

Three new frontend tests verify actual recorded-result rendering and scope, unavailable artifacts without fake metrics, and API errors with a retry action. The previous 30 frontend and 122 backend regressions remain. The auth browser flow tests real login/restoration, private saved history, JSON export, new scan, reload persistence, deletion, profile persistence and logout; the password test changes/relogs/restores the temporary password.

Live Supabase ownership tests are recorded separately in [phase5-live.json](test-results/phase5-live.json). They use two isolated reserved-domain accounts and real Auth/Postgres/RLS plus registries/OSV, checking all four scan modes, bidirectional report/download/delete denial, profile isolation, direct Data API grants/RLS, forged-evidence rejection, search/filter/stats, idempotent save, owned exports/deletion and fresh-app persistence. Administrative confirmation is disclosed; no real inbox mail round trip is claimed. Cleanup status is included in the final evidence. No database policy or migration was weakened for testing.

Security advisors retain only the known disabled leaked-password-protection warning; application table/view/helper warnings are absent. The actual backend secret is checked against Git-eligible text and production assets without printing its value. Environments, fixtures, logs, dependencies and builds remain ignored. No paid service, large dataset, package execution or public deployment was used.

## Failures found and resolved

The initial Phase 4.1 audit reproduced off-screen account content, tablet navigation collision, intrinsic table/card expansion, loading skeleton overflow, long badge/CVSS wrapping and light/dark contrast failures. Root fixes and before/after evidence are in [the audit](PHASE_4_1_RESPONSIVE_AUDIT.md).

Phase 5's new chart screen-reader table initially exceeded 320px due to table intrinsic width under a screen-reader-only class; moving the hiding class to a wrapper fixed it. Screenshot review found cramped research columns despite no document overflow; minimum readable table widths inside local scroll containers fixed that. A live dashboard load exceeded Playwright's default 5s assertion window; network-backed assertions now allow 15s while the UI retains its real loading state. Failed runs were not counted as passes; subsequent successful reports are linked above.

These are functional and scoped accessibility checks, not physical-device, cross-engine, screen-reader-user or formal penetration-test certification. The production build was generated successfully; browser flows use local Vite development servers with the real backend. Source-boundary agreement, synthetic conformance and descriptive registry concordance must not be described as model security accuracy.
