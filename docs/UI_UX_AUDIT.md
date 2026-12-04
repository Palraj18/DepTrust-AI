# DepTrust AI: Phase 3 UI/UX & Usability Audit

Conducted **4 December 2026** against the initial Phase 3 frontend (`http://localhost:5173/`) prior to the Phase 3.5 redesign.

## 1. Original Usability & Visual Hierarchy Problems Identified

1. **Academic & Implementation Jargon Exposed to Ordinary Users**:
   - Terms like *Assessment Units*, *Registered (Public)*, *Confirmed Absent*, *Vulnerable Units*, *Uncertain / Unsupported*, *Caller-Declared AI-Generated Origin*, *Verification Strategy (B0 / B0+)*, *Ephemeral Reports*, and *Dependency Verification Matrix* overwhelmed non-security users.
   - Internal research labels (`rules 0/30`, `based on docs/examples/live_scan.json`, `FastAPI v0.2.0`) appeared prominently on the public landing page.
2. **Confusing Heuristic Score (`0 / 30`)**:
   - Vulnerable packages (such as `lodash@4.17.20` with 4 known CVEs/GHSAs) displayed `Heuristic Index: 0 / 30` directly in the main results table, misleading beginners into thinking `0 / 30` meant low risk or safe.
3. **Confusing Combined KPI Count**:
   - `Uncertain / Unsupported` combined `uncertain_findings` and `unsupported_dependencies` (`3 + 1 = 4` on a 4-package scan), making beginners think every package was uncertain.
4. **Buried Actionable Findings & Unsorted Severity**:
   - On `/results/:id`, users had to scroll past multiple banners, 6 identical KPI cards, and 2 charts to reach the dependency table.
   - Opening the Package Detail Drawer (`Inspect`) placed `Declaration Context`, `Public Registry Metadata`, and `Info` findings at the top, pushing `High` vulnerabilities and fixed version boundaries below the 800px fold.
5. **Fragmented Workflow & Redundant Navigation**:
   - Users had to switch across separate sidebar pages (`Scan Results`, `Explainability`, `Vulnerabilities`, `Reports & Export`) to understand a single scan.
   - `Auth (Phase 4)` was exposed directly in the primary sidebar, and `New Scan` appeared redundantly in the header even on `/scanner`.
6. **Scroll Restoration, Horizontal Table Overflow & Scrollbar Contrast**:
   - Navigating from `/scanner` to `/results/:id` preserved vertical scroll offset, cutting off the top summary.
   - The 8-column results table overflowed horizontally at `1280×800`, clipping columns and showing bright white native scrollbars on dark surfaces.
7. **Empty Dashboard Clutter**:
   - First-time `/dashboard` showed 6 identical `0` KPI rectangles above the empty state.
8. **Single Monolithic Bundle**:
   - Phase 3 shipped a single `1,167.26 kB` (`345.37 kB` gzip) JS chunk without route-based code splitting or lazy-loaded charts.

## 2. Recoverable Checkpoint

Before Phase 3.5 edits began, the Phase 3 baseline (`src/`, `index.html`, `package.json`, `vite.config.js`) was preserved in the conversation scratch checkpoint directory (`scratch/phase3-checkpoint/`). No credentials, virtual environments, or large datasets were committed.
