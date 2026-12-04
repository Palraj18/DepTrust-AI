# Phase 4.1 responsive and usability audit

4 December 2026. The active workspace was verified as DepTrust-AI. A credential-scanned, recoverable source checkpoint containing 174 files is at `.git/deptrust-checkpoints/before-phase4-1-and-5.zip`; it contains a SHA-256 manifest, not environments, keys, browser storage, dependencies or generated builds. Extract it into a separate directory when reviewing the baseline; do not overwrite later work blindly. The project had no prior committed baseline. No destructive Git/database operation was used.

## Findings and fixes

| Problem observed | Root cause and change |
|---|---|
| Mobile account menu starts at x=-152.9px on a 320px viewport | Fixed-width, right-aligned absolute child of a trigger near the left side of the header. Replaced native details with a Radix Dropdown Menu portal, viewport collisions, 12px safe padding, bounded width/height, wrapping email and accessible menu actions. |
| Tablet public header exceeds 768px | Full navigation and desktop action cluster appeared together too early. Full navigation now appears at the XL breakpoint; compact branding and essential actions fit smaller screens. |
| Loading views exceed small screens | Fixed 320px skeleton width exceeded padded content. Skeletons now respect maximum available width. |
| Research table expands grid tracks | Cards used automatic intrinsic minimum widths. Cards and main content can now shrink; wide tables scroll inside their own container. |
| Long engine labels, UUIDs and CVSS text overflow | Unbreakable badge/text min-content sizes. Bounded wrapping preserves the full text; no security evidence is clipped or hidden. |
| Mobile navigation lacks modal keyboard behavior | Replaced custom overlay with Radix Dialog focus trapping, Escape dismissal, accessible title and return focus. |
| Drawer title truncation and description linkage | Titles wrap, close targets are larger, scrollable content shrinks correctly, and descriptions have explicitly linked IDs. |
| Light and dark color contrast failures | Tailwind dark utilities followed system preference while the app used a class. Added the class-based dark variant, stronger light cyan text/button colors and adjusted muted text in both themes. |
| Touch/low-power usability | Coarse-pointer controls have 44px minimum heights and 16px form text; crowded scanner-status decoration hides on narrow headers. Hero choices are native pressed buttons rather than incomplete custom tabs. Low-core, reduced-motion and data-saving environments use SVG; graphics initialization/context loss also falls back. |

The distinctive palette, cards, gradients, hover effects, page hierarchy, lazy-loaded Three scene and independent security findings remain. No blanket horizontal-overflow hiding was used to conceal layout defects. Ordinary responsive labels may truncate in the compact header; full evidence and menu labels remain accessible.

## Before and after evidence

- [Before: clipped account menu, 320px](test-results/phase4-1-menu-before-320.png)
- [After: wrapped long address, 320px dark](test-results/phase4-1-menu-after-320-dark.png)
- [After: 320px light](test-results/phase4-1-menu-after-320-light.png)
- [After: 768px light](test-results/phase4-1-menu-after-768-light.png)
- [After: 1440px dark](test-results/phase4-1-menu-after-1440-dark.png)

After screenshots stress a synthetic long email **in presentation only**, without changing Auth identity. No credentials are included.

## Executed verification

Baseline before changes: backend **122 passed / 3 live deselected**; frontend **30 passed** and lint passed. The real Supabase script separately passed its ten outcome groups with two temporary accounts and all four scan modes.

The new Edge responsive matrix passed **18/18** tests: widths **320, 360, 375, 390, 414, 768, 1024, 1440, 1920px**, each in **light and dark**. Each test visits landing, login, registration, recovery/reset/callback states, public help/research, authenticated dashboard, all four scanner forms, history, account, settings, reports, populated results, package detail drawer, explainability and vulnerabilities. It checks document overflow, runtime errors, long-email menu bounds, Escape/focus behavior and mobile navigation. Loading states encountered during navigation are included. Matrix duration: **3.4 minutes**. [Machine-readable report](test-results/phase4-1-browser.json).

Accessibility/fallback checks passed **3/3**: axe-core 4.14.1 found **zero WCAG 2 A/AA and 2.1 A/AA violations on 11 pages in each theme**; additional checks exercised mobile touch selection, keyboard Space, reduced motion and a simulated two-core fallback. [Light results](test-results/phase4-1-accessibility-light.json), [dark results](test-results/phase4-1-accessibility-dark.json), [browser report](test-results/phase4-1-axe-browser.json). Axe results cover the executed page states, not an accessibility certification or screen-reader user study.

The existing live auth browser regression is retained in `phase4.spec.js`; its Phase 4.1 run is recorded in [auth regression](test-results/phase4-1-auth-regression.json). Frontend lint and production build passed. Final Phase 4.1 build took **1.31s**, main JS **409.00 kB / 119.76 kB gzip**, stylesheet **45.49 kB / 9.14 kB gzip**. Baseline main JS was 368.10 / 105.08 kB; accessible menu primitives add payload. Lazy Three vendor remains **540.19 / 133.71 kB**, retaining the existing nonfatal chunk warning. Build time and browser-suite duration are local observations, not field performance or FPS measurements.

## Commands and limitations

With local servers running and opt-in temporary accounts prepared by `backend.scripts.phase4_live`:

```powershell
cd frontend
npm test
npm run lint
npm run build
$env:DEPTRUST_LIVE_BROWSER='1'
$env:DEPTRUST_BROWSER_REPORT='../docs/test-results/phase4-1-browser.json'
npx playwright test responsive.spec.js
$env:DEPTRUST_BROWSER_REPORT='../docs/test-results/phase4-1-axe-browser.json'
npx playwright test accessibility.spec.js
```

These are Chromium/Edge automated viewport and touch-emulation checks, not physical-device or Safari/Firefox certification. The matrix uses reduced motion for deterministic layout checks; the original lazy 3D code remains available, with explicit fallback checks. No formal contrast/keyboard audit of every possible upstream advisory or malformed input is claimed. Email delivery/SMTP limitations from Phase 4 remain. No public deployment or production data migration was performed.

Phase 5 continues after this responsive gate. Later research UI changes must rerun the same matrix and regression checks.
