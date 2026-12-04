# Frontend Implementation: Phase 3

Implemented **4 December 2026** inside `frontend/` against the FastAPI v0.2.0 backend contract ([API_CONTRACT.md](API_CONTRACT.md) and [openapi.json](openapi.json)).

## 1. Technology Stack & Installed Versions

Verified on Node **22.13.0** and npm **11.4.2**:

- **React / ReactDOM**: `^19.3.1` (`react-is ^19.3.1`)
- **Vite / @vitejs/plugin-react**: `^8.4.1` / `^6.3.1`
- **Tailwind CSS / @tailwindcss/vite**: `^4.3.5` / `^4.3.5`
- **Radix UI Primitives** (shadcn/ui pattern in JavaScript/JSX): `@radix-ui/react-dialog`, `@radix-ui/react-select`, `@radix-ui/react-slot`, `@radix-ui/react-switch`, `@radix-ui/react-tabs`, `@radix-ui/react-tooltip`
- **Icons, Charts, Routing, State, Forms, Motion**: `lucide-react ^1.87.0`, `recharts ^3.11.3`, `react-router-dom ^7.18.7`, `@tanstack/react-query ^5.108.4`, `react-hook-form ^7.92.0`, `motion ^14.14.0`
- **Tooling & Testing**: `eslint ^9.39.4`, `vitest ^5.1.2`, `@testing-library/react ^16.3.2`, `@testing-library/jest-dom ^6.9.1`, `jsdom ^28.1.0`

## 2. Design System (`src/styles/tokens.css` & `src/index.css`)

- **Visual Identity**: Precision cybersecurity observatory aesthetic with custom SVG shield + dependency graph mark (`DepTrustLogo`), Bento Grid operational summaries, restrained cyan/teal accents, subtle glassmorphism (`surface-glass`), and tabular monospace metadata (`JetBrains Mono` + `Inter`).
- **Themes & Accessibility**: Full Dark and Light themes (`ThemeContext`) persisted strictly for UI preferences (`deptrust.ui.preferences`), compact/comfortable density options, `MotionConfig` reduced-motion support, keyboard navigation, and visible focus rings.
- **Non-Binary Semantic Palette**: Distinct visual tokens for `exists` ("Registered" — never "Safe"), `not_found_public` ("Confirmed Absent"), `matched` ("Advisories Matched"), `reported_malicious`, `suspicious_indicator`, `unknown`/`version_unresolved` ("Uncertain"), and `unsupported`/`invalid`.

## 3. Architecture & Modules

- `src/api/client.js` & `src/api/scans.js`: Centralized `fetch` client with `AbortController` timeouts, loopback-only runtime URL validation, structured `ApiClientError` normalization (400/403/404/408/413/415/422/429 + `Retry-After`/500/network), and Vite proxy support (`/api` and `/health` → `http://127.0.0.1:8000`).
- `src/context/ScanSessionContext.jsx`: Ephemeral in-memory storage of session `ScanReport` objects; intentionally avoids persisting sensitive manifests or scan reports to `localStorage`.
- `src/utils/classification.js`, `src/utils/validation.js`, `src/utils/formatters.js`: Exact backend state mappers, client-side UTF-8 and 256 KiB / 100-declaration boundary checks, safe URL checks, and CSV parser.
- `src/components/`: Reusable UI primitives, `AppShell` (collapsible sidebar, breadcrumbs, live backend status, mobile drawer), `ErrorBoundary`, scanner forms (`ManualScannerForm`, `ManifestEditorForm`, `FileUploadForm`), `FindingsTable`, `PackageDetailDrawer`, and Recharts visualizations with numeric table equivalents.

## 4. Security & Truthfulness Controls

- Untrusted package metadata (names, descriptions, deprecation notices, advisory summaries, explanations) is rendered exclusively as escaped React JSX text with zero `innerHTML` usage.
- External reference URLs are validated (`http:`/`https:`, no embedded credentials) and opened with `rel="noopener noreferrer"`.
- No uploaded file or package is ever executed or installed.
- Operational counts, missing heuristic scores (`null` → `Unavailable`), and unexecuted ML evaluations (`Pending Evaluation`) are never fabricated or conflated.

## 5. Pending Features (Future Phases)

- **Phase 4 Authentication & Persistent History**: Connect `AuthPreviewPage` and `HistoryPage` to provisioned Supabase Auth (`@supabase/supabase-js`) and backend JWKS + RLS ownership enforcement.
- **Phase 4+ Research Evaluation & Conditional ML**: Populate `ResearchAnalyticsPage` tables and `ExplainabilityPage` lexical baseline slot once audited datasets pass the Phase 1 split gate.
