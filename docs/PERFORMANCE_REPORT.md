# DepTrust AI: Phase 3.5 Performance & Bundle Report

Measured **4 December 2026** via `vite build` (Vite `8.4.1`) and browser verification on `http://localhost:5173/`.

## 1. Before vs. After Production Bundle Sizes

| Metric | Phase 3 Baseline | Phase 3.5 Optimized | Change |
|---|---:|---:|---:|
| **Initial Entry JS Chunk** (`index-*.js`) | `1,167.26 kB` (`345.37 kB` gzip) | **`141.40 kB`** (**`46.59 kB`** gzip) | **-87.9% raw / -86.5% gzip** |
| Shared `react-vendor` chunk | Bundled in entry | `206.23 kB` (`64.68 kB` gzip) | Cached vendor split |
| Shared `motion-vendor` chunk | Bundled in entry | `138.31 kB` (`46.50 kB` gzip) | Cached vendor split |
| Lazy-loaded `charts-vendor` (Recharts) | Bundled in entry | `427.70 kB` (`121.92 kB` gzip) | Loaded only when charts render |
| Lazy-loaded `three-vendor` (Three.js) | Not present | `540.19 kB` (`133.71 kB` gzip) | Loaded only on `/` when WebGL + motion allowed |
| CSS Bundle (`index-*.css`) | `36.77 kB` (`7.52 kB` gzip) | `43.38 kB` (`8.69 kB` gzip) | Includes theme & spatial styles |

### Route-Split Page Chunks (Loaded On Demand)
- `LandingPage`: `18.91 kB` (`5.54 kB` gzip)
- `DashboardPage`: `11.81 kB` (`2.88 kB` gzip)
- `ScannerPage`: `64.30 kB` (`21.23 kB` gzip)
- `ScanResultsPage`: `68.38 kB` (`19.51 kB` gzip)
- `ResearchAnalyticsPage`: `14.12 kB` (`3.69 kB` gzip)
- `SettingsPage`: `8.82 kB` (`2.63 kB` gzip)
- `HelpGuidePage`: `7.83 kB` (`2.53 kB` gzip)
- `HistoryPage`: `5.25 kB` (`2.11 kB` gzip)

## 2. Optimizations Implemented

- **Route-Based Code Splitting**: All 12 route views load lazily via `React.lazy()` and `<Suspense fallback={<PageLoader />}>` in `src/App.jsx`.
- **Vendor Manual Chunking**: Configured `build.rolldownOptions.output.manualChunks` in `frontend/vite.config.js` for `react-vendor`, `motion-vendor`, `charts-vendor`, and `three-vendor`.
- **3D Scene Performance Guards (`HeroDependencyScene3D.jsx` & `HeroDependencyShowcase.jsx`)**:
  - Lazy-loaded WebGL canvas using explicit named imports from `three`.
  - Device pixel ratio capped at `Math.min(window.devicePixelRatio || 1, 1.75)`.
  - `IntersectionObserver` + `document.hidden` pauses `requestAnimationFrame` when offscreen or backgrounded.
  - Automatic lightweight SVG fallback when WebGL is unavailable, `navigator.hardwareConcurrency <= 2`, or `prefers-reduced-motion` is active.
  - Full WebGL geometry, material, listener, and renderer disposal on unmount.

## 3. Observed Runtime Timings & Measurement Limitations

- Wall-clock cold navigation to `http://localhost:5173/` in browser testing completed in **`379 ms`** (`HTTP 200`, 50 requests / 44 dev modules, 0 console errors).
- `page.evaluate` is disabled inside the automated `webview_browser` worker sandbox, so browser `PerformanceObserver` LCP, INP, and CLS metrics could not be programmatically extracted in that environment; real-device Lighthouse/Chrome DevTools profiling remains recommended before any public release.
