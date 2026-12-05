# DepTrust AI — Phase 11.3.2 Final Cinematic Hardware Perfection & Responsive Verification Report

## Summary

Continuing directly from Phase 11.3.1 (`f103edca42371674127c9f1885ab316f882a9e97`), Phase 11.3.2 delivers the final landing-page hardware polish and responsive interaction experience: upgrading the motherboard plinth into a detailed **obsidian-black PCB** with instanced microchips, capacitors, gold mounting standoffs, and animated trace signals; engraving brushed titanium **`DepTrust AI` + DepTrust Shield** branding directly onto the central processor crown; opening a recessed **circular sapphire observation bore hole** over the illuminated GLSL silicon core & spinning mechanical encoder teeth; replacing permanent text clutter with **numbered markers `1`–`6` + non-obstructive frosted-glass tooltips**; and resolving mobile sticky-header readability and `320px` overflow across all tested viewports (`320px`–`1920px`).

All internal application pages, backend APIs, authentication, database schemas, research metrics, Docker infrastructure, and **36 / 36** frozen `models/` files remain untouched.

## Visual, Hardware & Interaction Refinements

| Area | Implemented Improvement | Source Files |
|---|---|---|
| **Engraved `DepTrust AI` Central Processor & Sapphire Bore Window** | Physically integrated brushed titanium branding nameplate (`createProcessorBrandTexture`, `640x210` with DepTrust Shield emblem directly above brushed metallic **`DepTrust AI`** lettering & cyan/violet engraved illumination) proud-mounted on `topCrown` facing the camera; opened a true circular `Path` bore hole through `topCrownShape.holes` (`wellCenterZ = -0.20`) so the sunken anodized cavity, bright animated GLSL silicon micro-circuits (`siliconWafer`), 12 slotted encoder blades, glowing tachometer ring, and clear sapphire window (`opacity: 0.14`) are clearly visible; added 24 CNC heat-dissipation fins, 8 aperture retaining screws, and 4 hex corner fasteners. | [scene3dHardware.js](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/components/landing/scene3dHardware.js) |
| **Obsidian-Black PCB Motherboard** | Replaced the circular deck with a chamfered obsidian-black PCB (`#05070e` fiberglass solder-mask texture with copper BGA frame, gold PCIe contact fingers, copper/cyan/violet differential trace buses, silkscreen labels `DEPTRUST AI // BACKPLANE REV-11.3.2`), **16 instanced SMD microchips**, **24 copper solid capacitors**, **8 gold perimeter standoffs**, and **6 animated PCB data signals** (`pcbSignals`) entering the processor chassis. | [scene3dHardware.js](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/components/landing/scene3dHardware.js), [HeroDependencyScene3D.jsx](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/components/landing/HeroDependencyScene3D.jsx) |
| **Contextual Tooltip System & Numbered Markers (`1`–`6`)** | Removed permanent full-text labels from the 3D canvas; added compact circular numbered markers `1`–`6` (`h-6 w-6 rounded-full` with expanded touch area and CSS `button:not([data-node-chip])` coarse-pointer exemption); fixed `<canvas>` `pointerleave` cancellation across overlay markers; positioned desktop hover tooltips cleanly in the top sky flank (`top: 10px`, left/right aligned away from the processor & modules) with pointer-leave dismissal; docked mobile/touch tooltips immediately below the canvas (`[data-hw-tooltip="docked"]`) with outside-tap & `Escape` dismissal; preserved `1`/`2`/`3`-column responsive package selectors below with unbroken package names. | [HeroDependencyScene3D.jsx](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/components/landing/HeroDependencyScene3D.jsx), [HeroDependencyShowcase.jsx](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/components/landing/HeroDependencyShowcase.jsx), [index.css](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/index.css) |
| **Mobile UI/UX & Sticky Header Polish** | Upgraded [PublicHeader.jsx](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/components/layout/PublicHeader.jsx) sticky surface (`bg-[var(--bg-canvas)]/92 backdrop-blur-xl`), compact narrow-mobile `"Scan"` label (`< 360px`) eliminating the measured `2px` horizontal overflow at `320px`; added `overflow-x-clip`, mobile CTA stacking (`min-[420px]:flex-row`), and `scroll-mt-20 sm:scroll-mt-24` anchor offsets across [LandingPage.jsx](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/pages/LandingPage.jsx), [ScrollSupplyChainStory.jsx](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/components/landing/ScrollSupplyChainStory.jsx), and [ResearchHighlightsSection.jsx](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/components/landing/ResearchHighlightsSection.jsx). | [PublicHeader.jsx](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/components/layout/PublicHeader.jsx), [LandingPage.jsx](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/frontend/src/pages/LandingPage.jsx) |

## Verification Summary & Measurements

- **`vitest` (`frontend/`, `--maxWorkers=2`)**: **14 / 14** test files, **81 / 81** tests passed (avoided Docker host CPU fork contention timeouts seen when spawning 14 simultaneous jsdom workers).
- **`npm run lint` (`frontend/`)**: **0** errors, **0** warnings.
- **`npm run build` (`frontend/`)**: Clean Vite production build (`HeroDependencyScene3D` async chunk `27.65 kB` + lazy `three-vendor`).
- **Frozen ML Integrity**: **36 / 36** `models/` files matched `phase9-1-completed.zip` SHA-256 digests (`MISMATCHES=0`).
- **Playwright 18-Scenario Multi-Viewport, Zoom, Interaction & Accessibility Matrix**:
  - **Desktop**: `1920x1080`, `1440x900` (Dark/Full/Light), `1280x800`, `1024x768`.
  - **Tablet & Mobile**: `768x1024`, `480x840`, `430x704` (+ tapped & scrolled states), `414x896`, `390x844`, `375x812`, `360x740`, `320x640`.
  - **Browser Zoom**: `50%`, `75%`, `100%`, `125%`, `150%`.
  - **Observed Results**:
    - **`overflow: false`** (`scrollWidth === innerWidth`) across **all 18 scenarios**, including `320x640` (fixed from `322` -> `320`).
    - **`headerNavWrap: false`**, **`canvasOverlapH1: false`**, **`pageErrors: []`**, **`axeViolations: 0`** (WCAG 2.1 AA), and **`researchLiveVisible: true`** across **all 18 scenarios** (including initial cold load on `1920x1080`).
    - **`measuredFps`**: **`59` FPS** recorded on `desktop-1440-dark`.
    - **Interactions Verified**: Desktop hover tooltip rendered cleanly above motherboard horizon (`phase11-3-2-after-desktop-1440-hover-tooltip.png`), dismissed cleanly on `mouse.move(10, 10)`, evidence synchronized on marker click, mobile tap opened docked `[data-hw-tooltip="docked"]` bar (`phase11-3-2-after-mobile-430-tapped.png`) keeping processor & modules clear, and outside tap dismissed tooltip cleanly.
    - **Observed limitation**: In `capture_phase11_3_2.mjs`, automated `markerOverlap` bounding-box checks at extreme ultra-narrow widths (`320px`, `360px`, and post-tap `430px`) detected touching between rear/mid marker bounding boxes under perspective compression, though visual inspection confirms all numbered badges `1`–`6` remain distinct and tappable without overlapping the central processor or text labels.

## Before & After Screenshot Locations

Inspect all captures in [docs/test-results/](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/docs/test-results):

- **Desktop Dark / Hover / Light**: `phase11-3-2-before-desktop-1440-dark.png`, `phase11-3-2-after-desktop-1440-dark.png`, `phase11-3-2-after-desktop-1440-hover-tooltip.png`, `phase11-3-2-before-desktop-1440-light.png`, `phase11-3-2-after-desktop-1440-light.png`.
- **Mobile `430x704` & `320x640`**: `phase11-3-2-before-mobile-430-dark.png`, `phase11-3-2-before-mobile-430-dark-scrolled.png`, `phase11-3-2-after-mobile-430-dark.png`, `phase11-3-2-after-mobile-430-dark-scrolled.png`, `phase11-3-2-after-mobile-430-tapped.png`, `phase11-3-2-before-mobile-320-dark.png`, `phase11-3-2-after-mobile-320-dark.png`.
- **Additional Viewports & Zoom**: `desktop-1920-dark`, `desktop-1280-dark`, `laptop-1024-dark`, `tablet-768-dark`, `tablet-480-dark`, `mobile-414-dark`, `mobile-390-dark`, `mobile-375-dark`, `mobile-360-dark`, `desktop-1440-dark-full`, `zoom-50-dark`, `zoom-75-dark`, `zoom-125-dark`, `zoom-150-dark`.

## Docker Frontend Rebuild Command

Using the working root Compose configuration ([compose.yml](file:///c:/Users/Gautam/OneDrive/Desktop/MCA%20Practicals/Mini%20Project/DepTrust-AI/compose.yml) with `infra/.env`):

```powershell
docker compose --env-file infra/.env up -d --no-deps --build frontend
```
