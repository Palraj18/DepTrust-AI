# DepTrust AI — Phase 11.2 Premium Landing Page Visual Correction Report

## Summary

Phase 11.2 directly audited the live `http://localhost:5173/` landing page across viewports and browser zoom levels (`50%`, `75%`, `100%`, `125%`, `150%`) before editing code, identified every visual and scaling defect, and rebuilt the landing hero, 3D WebGL dependency security scene, navigation bar spacing, and section rhythm cleanly—leaving all backend APIs, authentication, ML models, SHAP explanations, scanners, and workspace pages untouched.

## Issues Found During Before-Inspection & Fixes Applied

| Before Issue (`localhost:5173`) | Root Cause Identified | Phase 11.2 Fix |
|---|---|---|
| Oversized, overly wide hero headline (`Syne` 800 stretched across 4 tall lines) | `font-editorial` (`Syne`) used wide geometric proportions at large `clamp()` bounds | Switched Landing hero H1 and section headings to crisp **`Space Grotesk`** (`font-display`) with tight `-0.035em` tracking and responsive `clamp(2.05rem, 3.85vw, 3.55rem)` sizing |
| Basic colored spheres resembling toy planets | `HeroDependencyScene3D` used simple `SphereGeometry` + thick `RingGeometry` halos | Replaced with a faceted glass `MeshPhysicalMaterial` + wireframe geodesic `OctahedronGeometry` security core, brushed titanium inner kernel, thin gyroscope rings, Fresnel shader halo, octahedral crystal dependency nodes, curved `QuadraticBezierCurve3` optical fiber paths with inward data pulses, and live GPU-projected translucent glass node labels |
| 3D scene overlapped headline (`h1Rect.right = 880` vs `canvasRect.left = 374`) and scaled inconsistently across zoom | Full-bleed `absolute inset-0` canvas competed horizontally with overlay typography | Moved the WebGL viewport into a dedicated, strictly bounded 12-column right-stage (`lg:col-span-6`) with `ResizeObserver` aspect-aware camera distance (`6.9` desktop / `8.6` narrow) so typography and WebGL never collide at `50%`–`150%` zoom |
| Nav links collapsed prematurely at 125% zoom (`1152px`) or risked wrapping | `xl:flex` hid nav below 1280px and lacked `whitespace-nowrap` | Switched desktop nav to `lg:flex` (`1024px+`) with `whitespace-nowrap shrink-0` in `PublicHeader.jsx`; verified all 5 links stay single-line (`28px` height) across `50%`–`125%` zoom |
| Excessive vertical padding & visual noise below hero | Large vertical paddings (`py-16 lg:py-24`) created tall blank gaps | Tightened section spacing (`py-6 sm:py-9 lg:py-12` hero, `py-12 lg:py-16` sections), kept all 5 node pills on one row, and tuned SVG footer watermark proportions |

## Verification Summary

All checks ran against the final Phase 11.2 build (`frontend/dist/`):

- **`npm test` (`frontend/`)**: **14 / 14** test files, **81 / 81** tests passed.
- **`npm run lint` (`frontend/`)**: **0 errors, 0 warnings**.
- **`npm run build` (`frontend/`)**: Built cleanly.
- **Responsive, Browser Zoom & Accessibility Sweep** (`docs/test-results/phase11-2-before-*.png` vs `docs/test-results/phase11-2-after-*.png`):
  - Verified viewports: `1440x900` (Dark & Light), `1280x800`, `768x1024` (tablet), `390x844` (mobile).
  - Verified browser zoom levels: `50%` (`2880x1800`), `75%` (`1920x1200`), `100%` (`1440x900`), `125%` (`1152x720`), `150%` (`960x600`).
  - Measured results across all 10 scenarios: `overflow: false`, `headerNavWrap: false`, zero overlap between `h1` and `<canvas>`, and `0` `@axe-core/playwright` WCAG 2.1 AA violations on Dark, Light, Mobile 390, and 125% Zoom checks.

## Docker Frontend Rebuild Note

If `http://localhost:5173/` is served by the Docker `frontend` container, run on the host to update the running container image with the Phase 11.2 build:

```powershell
docker compose --env-file infra\.env -f infra\compose.integration.yml up -d --no-deps --build frontend
```
