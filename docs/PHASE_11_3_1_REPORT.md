# DepTrust AI — Phase 11.3.1 Photorealistic Cinematic 3D Intelligence Engine Report

## Summary

Continuing directly from Phase 11.3 (`7cb3583cc9a286ec4efb8d94c1aab44064326241`), Phase 11.3.1 replaces the earlier transparent-ball & cylindrical-capsule 3D hero scene with a machined, industrial cybersecurity hardware visualization rendered at a 3/4 studio product camera angle—featuring an octagonal beveled gunmetal/titanium central processor unit, a recessed GLSL quantum-circuitry die behind an anti-reflective sapphire observation window, 6 NVMe-inspired dependency cartridge modules mounted on a copper/violet/cyan etched motherboard backplane, dual-strand optical-fiber conduits with directional light packets, studio 3-point + rim lighting, and full cross-theme/responsive/zoom verification.

All internal authenticated workspace pages, backend APIs, database schemas, authentication flows, research metrics, Docker configuration, and **36 / 36** frozen `models/` files remain untouched.

## Visual & Technical Upgrade

| Component | Before (Phase 11.3) | After (Phase 11.3.1) | Source Files |
|---|---|---|---|
| **Central Security Core** | Translucent faceted `IcosahedronGeometry` ball with rotating wireframe & thin outer gimbal ring. | Machined chamfered octagonal gunmetal chassis (`ExtrudeGeometry` with real bevels), upper brushed-titanium armor plate with 4 hex corner fasteners, **16 instanced CNC heat-dissipation fins**, front/rear cyan exhaust accents, **6 machined SFP+ perimeter optical ports** with individual reactive status LEDs, recessed dark anodized cavity containing **counter-rotating slotted encoder turbine rings** + **custom GLSL silicon core wafer**, covered flush by an **anti-reflective sapphire observation lens**. | [scene3dHardware.js](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/components/landing/scene3dHardware.js), [HeroDependencyScene3D.jsx](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/components/landing/HeroDependencyScene3D.jsx) |
| **Dependency Modules** | 6 small symmetric orbital hex cylinders floating in air. | 6 stepped hardware cartridges arranged in two 3-bay left/right flanks (`lodash@4.17.20`, `ai-fast-utils`, `@types/is-number`, `requests==2.19.1`, `react@^18.0.0`, `ai-helper-x (ML)`), each built from beveled aluminum housing, side cooling rails, miniature internal PCB die visible under recessed inspection glass, SFP+ front transceiver socket, and semantic status LED bar. Updated `FallbackNetworkSVG` to match the beveled core + orthogonal PCB traces architecture. | [scene3dHardware.js](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/components/landing/scene3dHardware.js), [HeroDependencyShowcase.jsx](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/components/landing/HeroDependencyShowcase.jsx) |
| **Optical-Fiber Conduits** | Thin single-tube arcs radiating out of a central sphere. | Dual-strand `CatmullRomCurve3` + `TubeGeometry` armored conduits routed from central edge transceivers across the motherboard channel into each module socket, paired with directional elongated `CapsuleGeometry` light packets oriented along curve tangents (`alignPacketAlongCurve`). Clicking or hovering highlights the conduit, activates the central port LED, and briefly pulses the core silicon circuitry shader (`uPulseBoost`). | [scene3dHardware.js](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/components/landing/scene3dHardware.js), [HeroDependencyScene3D.jsx](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/components/landing/HeroDependencyScene3D.jsx) |
| **Studio Lighting, Textures & Stage** | Starfield dust + bright washed fog on Light mode. | In-memory procedural `CanvasTexture` brushed-metal roughness map, etched motherboard backplane (`DEPTRUST // CORE-09`, `STATIC-AST · OSV-SYNC`), miniature module PCB map, `PMREMGenerator` + `RoomEnvironment` reflections, `ACESFilmicToneMapping`, 3-point + violet/cyan rim lights, restrained dual volumetric beam shaders, soft circular dust shader, integer-DPR gated selective `UnrealBloomPass` (`threshold: 0.94`), and deep studio `#060913` stage well preventing Light-theme glare washout. | [scene3dHardware.js](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/components/landing/scene3dHardware.js), [HeroDependencyShowcase.jsx](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/components/landing/HeroDependencyShowcase.jsx) |

## Verification Results

All checks ran against the final Phase 11.3.1 code and `frontend/dist/` production build:

- **`npm test` (`frontend/`)**: **14 / 14** test files, **81 / 81** tests passed.
- **`npm run lint` (`frontend/`)**: **0** errors, **0** warnings.
- **`npm run build` (`frontend/`)**: Built cleanly (`HeroDependencyScene3D` chunk `21.27 kB` + lazy `three-vendor`).
- **Frozen ML Hash Verification**: **36 / 36** `models/` files matched `phase9-1-completed.zip` SHA-256 digests (`MISMATCHES=0`).
- **Playwright Before-and-After Visual, Zoom, FPS & Accessibility Sweep**:
  - **Before captures**: `docs/test-results/phase11-3-1-before-*.png` (12 scenarios).
  - **After captures**: `docs/test-results/phase11-3-1-after-*.png` (12 scenarios).
  - **Covered scenarios**: `1920x1080` Dark, `1440x900` Dark (viewport + full page) & Light, `1280x800` Dark, `1024x768` Dark, `768x1024` Tablet Dark, `390x844` Mobile Dark, plus browser zoom `50%`, `75%`, `125%`, and `150%`.
  - **Measured telemetry**:
    - **`measuredFps`**: **`61` FPS** measured on `desktop-1440-dark`.
    - **`axeViolations`**: **`0`** across all 12 scenarios (WCAG 2.1 AA).
    - **`overflow`**: `false` (`scrollWidth === innerWidth`) across all 12 scenarios.
    - **`headerNavWrap`**: `false` across all 12 scenarios; `canvasOverlapH1`: `false` across all 12 scenarios; `pageErrors`: `[]`.
    - **Observed limitation**: On `desktop-1920-dark` (the initial Playwright cold load), `researchLiveVisible` reported `false` before the `/api/v1/research` request finished within the capture wait window; it reported `true` across all remaining 11 scenarios hitting the local backend. Procedural Three.js geometry is used (zero external `.glb` downloads) to keep initial chunk weight low; specular/lighting complexity automatically drops `UnrealBloomPass` if frame time exceeds `34ms` or on fractional browser DPR.

## Screenshot Locations (Before & After Comparison)

Compare identical viewports side by side in [docs/test-results/](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/docs/test-results):

- Desktop Dark (`1440x900`): `phase11-3-1-before-desktop-1440-dark.png` vs `phase11-3-1-after-desktop-1440-dark.png`
- Desktop Light (`1440x900`): `phase11-3-1-before-desktop-1440-light.png` vs `phase11-3-1-after-desktop-1440-light.png`
- Laptop (`1024x768`): `phase11-3-1-before-laptop-1024-dark.png` vs `phase11-3-1-after-laptop-1024-dark.png`
- Mobile (`390x844`): `phase11-3-1-before-mobile-390-dark.png` vs `phase11-3-1-after-mobile-390-dark.png`
- Zoom `125%` (`1152x720`): `phase11-3-1-before-zoom-125-dark.png` vs `phase11-3-1-after-zoom-125-dark.png`
- Additional full coverage: `desktop-1920-dark`, `desktop-1280-dark`, `desktop-1440-dark-full`, `tablet-768-dark`, `zoom-50-dark`, `zoom-75-dark`, and `zoom-150-dark` (`before` & `after`).

## Docker Frontend Rebuild Command

Using the project's active Docker Compose configuration ([compose.yml](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/compose.yml) with `infra\.env`, matching [scripts/deptrust.ps1](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/scripts/deptrust.ps1) — not the test-only `infra\compose.integration.yml` override):

```powershell
docker compose --env-file infra\.env up -d --no-deps --build frontend
```
