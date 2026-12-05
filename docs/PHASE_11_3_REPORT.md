# DepTrust AI — Phase 11.3 Ultra-Premium Cinematic Landing Page Experience Report

## Summary

Phase 11.3 elevates the public DepTrust AI landing page (`frontend/src/pages/LandingPage.jsx`) from the Phase 11.2 checkpoint (`16719d9063d816bede41d2e0b3825429250d7464`) into a cohesive, 10-section cinematic cybersecurity research experience featuring a physically realistic WebGL Dependency Intelligence Engine, synchronized interactive package nodes, explainable SHAP preview visualization, live audited research observatory highlights from `/api/v1/research`, and balanced Light/Dark spatial styling—while leaving all internal authenticated pages, backend APIs, Docker infrastructure, and all **36** frozen `models/` files untouched.

## Visual & Interactive Architecture

| Area | Phase 11.3 Implementation | Files |
|---|---|---|
| **3D Dependency Intelligence Engine** | `PMREMGenerator` + `RoomEnvironment` studio reflections, `ACESFilmicToneMapping`, custom GLSL quantum circuitry kernel shader, brushed titanium dual stator chassis with 6 radial fins, `MeshPhysicalMaterial` refractive glass shell (`transmission`, `ior: 1.48`, `clearcoat`), Fresnel rim halo shader, 6 hexagonal titanium-capped package capsules, `TubeGeometry` optical-fiber conduits with inward evidence pulses, raycast hover + click node selection, GPU-projected DOM package chips, adaptive desktop `EffectComposer` + `UnrealBloomPass` + `OutputPass` (automatically disabled on fractional browser DPR so `50%`–`150%` zoom renders crisp WebGL without MSAA FBO blit failures, plus `>34ms` slow-frame fallback). | [HeroDependencyScene3D.jsx](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/components/landing/HeroDependencyScene3D.jsx) |
| **Interactive Node Showcase & Strict Status Semantics** | 6 AI-generated dependency showcase nodes (`lodash@4.17.20` Red, `requests==2.19.1` Red, `ai-fast-utils@1.0.0` Amber, `react@^18.0.0` Violet, `ai-helper-x@0.1.0` Violet ML/SHAP preview, `@types/is-number@3.0.0` Teal) in a symmetrical 3×2 selector grid, synchronized optical-path/pulse highlighting, live evidence panel, SVG fallback (`prefers-reduced-motion` / low CPU / Save-Data), and explicit `Illustrative Demonstration` labeling. | [HeroDependencyShowcase.jsx](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/components/landing/HeroDependencyShowcase.jsx) |
| **10-Section Editorial & Bento Flow** | Connected narrative: (1) Aurora spatial hero + 3D showcase, (2) 3-card AI dependency threat surface, (3) 8-stage interactive static verification pipeline walkthrough (`ScrollSupplyChainStory`), (4) Supported npm & PyPI ecosystems Bento (`manifest`, `lockfile`, snippet AST & registry rules), (5) Interactive `VerificationPipelineDemo`, (6) Illustrative `ShapWaterfall` explainability preview on `ai-helper-x`, (7) Genuine live `/api/v1/research` KPI cards via React Query (`1,408` records, `36/36` controlled checks, explicit historical withholding notice, placeholder-free offline fallback), (8) 4-card micro-tilt Capabilities Bento, (9) Final `.border-beam` CTA (`Scan Packages Now`, `Register Account`, `Explore Research`, `Sign In`), and (10) `Footer`. | [LandingPage.jsx](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/pages/LandingPage.jsx), [ResearchHighlightsSection.jsx](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/components/landing/ResearchHighlightsSection.jsx) |
| **Aurora Mesh & Restrained 3D Card Tilt** | Added `.bg-aurora-layer` (`deptrust-aurora-drift` respecting `prefers-reduced-motion: reduce`), `.mask-grid-fade`, and optional `tilt` prop on `SpotlightCard` (`perspective(900px) rotateX/Y`). | [index.css](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/index.css), [SpotlightCard.jsx](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/components/ui/SpotlightCard.jsx) |

## Verification Matrix & Measurements

All automated checks ran against the final `frontend/dist/` production build after the fractional-DPR WebGL canvas fix and 3×2 pill layout refinement:

- **`npm test` (`frontend/`)**: **14 / 14** test files, **81 / 81** tests passed.
- **`npm run lint` (`frontend/`)**: **0** errors, **0** warnings.
- **`npm run build` (`frontend/`)**: Built cleanly with Vite (`HeroDependencyScene3D` code-split into an async `11.27 kB` chunk + `three-vendor`).
- **Frozen ML Integrity**: Verified **36 / 36** `models/` files match `phase9-1-completed.zip` SHA-256 digests (`MISMATCHES=0`).
- **Git Diff Check**: `git diff --check` exited `0`.
- **Playwright Multi-Viewport, Zoom & Accessibility Sweep** (`docs/test-results/phase11-3-*.png` against `vite preview` + live backend proxy at `127.0.0.1:8000`):
  - **Viewports**: `1920x1080` Dark, `1440x900` Dark (viewport + full page) & Light, `1280x800` Dark, `1024x768` Dark, `768x1024` Tablet Dark, `390x844` Mobile Dark.
  - **Browser Zoom Levels**: `50%` (`2880x1800`), `75%` (`1920x1200`), `100%` (`1440x900`), `125%` (`1152x720`), `150%` (`960x600`).
  - **Measured Results Across All 12 Scenarios**: `overflow: false`, `headerNavWrap: false`, `canvasOverlapH1: false`, `researchLiveVisible: true`, `pageErrors: []`, **`axeViolations: 0`** (WCAG 2.1 AA), and **`measuredFps: 61`** on `desktop-1440-dark`.

## Research Honesty & Boundaries Preserved

- Every synthetic/illustrative snippet, pipeline trace, 3D sample node, and SHAP feature preview on the landing page is explicitly labeled **`Illustrative Demonstration`**.
- Only live audited backend figures from `GET /api/v1/research` (`1,408` records, `36/36` controlled checks, and explicit historical real-world hallucination accuracy withholding) are shown as research metrics; when the API is unavailable, an explicit offline banner appears with zero invented numbers.
- No internal pages (`/dashboard`, `/scanner`, `/results`, `/reports`, `/settings`, `/admin`), backend routes, auth guards, or ML artifacts were modified.

## Docker Frontend Rebuild Note

If `http://localhost:5173/` is served by the Docker `frontend` container, run on the host to rebuild the `frontend` container image with the Phase 11.3 bundle:

```powershell
docker compose --env-file infra\.env -f infra\compose.integration.yml up -d --no-deps --build frontend
```
