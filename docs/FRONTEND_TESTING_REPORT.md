# Frontend Testing Report: Phase 3

Executed **4 December 2026** against the live local FastAPI backend (`v0.2.0` at `http://127.0.0.1:8000`) and Vite development server (`http://localhost:5173/`).

## 1. Automated Lint, Unit/Component Tests, and Production Build

Run from `frontend/`:

| Check | Command | Outcome | Notes |
|---|---|---|---|
| ESLint | `npm run lint` | **Passed (0 errors, 2 warnings)** | Fast-refresh export warnings on context hook exports only |
| Vitest | `npm test` | **Passed (3 files, 14 tests)** | Covers API client errors/timeouts/loopback validation, non-binary classification, manifest/CSV validation, Dashboard/Research/Auth/History truthfulness, and Package Detail Drawer open |
| Production Build | `npm run build` | **Passed (`vite build`, 1.13s)** | Emits `dist/index.html`, CSS (`36.77 kB`), and JS (`1,167.26 kB` / `345.37 kB` gzip) |

## 2. Live Browser E2E Verification (with FastAPI Backend)

| Test Case | Outcome | Observed Evidence |
|---|---|---|
| Landing page (`/`), pipeline tabs, dark & light mode toggle | **PASS** | `DepTrust AI` branding, `API v0.2.0` pill, interactive tabs (`PyPI: requests==2.19.1`, `Corroborated Absence Probe`), dark/light switch clean |
| Dashboard empty state (`/dashboard`) | **PASS** | `No Scans Recorded in This Session`, all 6 metric cards `0` |
| Manual npm scan (`lodash` `4.17.20`) | **PASS** | Redirected to `/results/...`, showed `Registered`, `Version Listed`, `4 Advisory Matches`, `Vulnerable Version` |
| Manual PyPI scan (`requests` `==2.19.1`) | **PASS** | Redirected to `/results/...`, showed `Registered`, `Version Listed`, `5 Advisory Matches`, `Vulnerable Version` |
| `package.json` example scan | **PASS** | 4 assessment units (`lodash`, `@types/is-number`, `react` unresolved, `local-example` unsupported) |
| `requirements.txt` example scan | **PASS** | `requests` (with marker), `numpy` (`version_unresolved`), `-r other-requirements.txt` (`unsupported`) |
| File upload (`sample-package.json`) | **PASS** | Multipart POST `/api/v1/scans/uploads` returned 3 units cleanly |
| Results filtering & row expansion | **PASS** | Search, ecosystem filter, and expandable coexisting findings verified |
| Package Detail Drawer (`Inspect` on `lodash`) | **PASS (after fix)** | Initial test uncovered `DialogPortal` missing `DialogPrimitive.Root`; fixed in `src/components/ui/Dialog.jsx`, added Vitest regression test, and re-verified clean open/close with zero console errors |
| Populated Dashboard (`/dashboard`) | **PASS** | Aggregated `12` scanned dependencies across `5` session scans, Recharts bar charts, and Recent Session Scans list |
| Explainability (`/explainability`) | **PASS** | `Engine: Evidence-Based & Rule-Based (metadata-rules-1)` badge, rule distribution, and evidence provenance |
| Vulnerabilities (`/vulnerabilities`) | **PASS** | 4 OSV advisories with verbatim CVSS vectors and fixed boundaries |
| Reports (`/reports`) | **PASS** | CSV preview (12 rows, HTTP 200), `report.json` download (HTTP 200, 27,389 B), `report.csv` download (HTTP 200, 6,410 B) |
| History, Research, Auth Preview | **PASS** | Ephemeral history banner, `Pending Evaluation` placeholders, and `Not Active (Phase 4)` auth disclosure verified |
| Backend unavailable state (`/settings`) | **PASS** | Applying `http://127.0.0.1:59999` triggered clean offline banner & `Offline / Unreachable` status; resetting restored `Connected` (`12ms`) |
| Mobile responsiveness (`390x844`) | **PASS** | `/dashboard`, `/scanner`, and mobile navigation drawer fit within `390px` viewport without horizontal overflow |

## 3. Issues Discovered and Fixed

1. **ESLint React 19 hook rules**: Removed synchronous `setState` inside `useEffect` in `ScanProgressNotice.jsx`, `ScannerPage.jsx`, and `ScanResultsPage.jsx`, and bound `MotionDiv = motion.div` in `VerificationPipelineDemo.jsx`.
2. **Radix DialogPortal wrapper**: `DrawerContent` in `src/components/ui/Dialog.jsx` originally passed `open`/`onOpenChange` without wrapping `DialogPrimitive.Portal` in `DialogPrimitive.Root`. Fixed and verified by both Vitest and browser E2E re-test.
