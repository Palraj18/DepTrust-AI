# DepTrust AI: Phase 3.5 Design System

## 1. Visual Identity & Brand Principles

- **Brand Name**: DepTrust AI
- **Logo Mark**: Faceted hexagonal security shield enclosing a 3-node dependency topology graph (`DepTrustLogo.jsx`).
- **Editorial + Spatial Direction**: Combines Space Grotesk display headlines, Inter body copy, and JetBrains Mono package/advisory identifiers over structured Bento Grids, subtle glassmorphic headers (`surface-glass`), liquid hero surfaces (`surface-liquid`), and cursor-aware spotlight cards (`SpotlightCard`).

## 2. Intentional Light & Dark Themes (`frontend/src/styles/tokens.css`)

- **Dark Theme (Obsidian Observatory)**: Deep midnight canvas (`#060911`), elevated slate cards (`#0c121e` / `#131c2e`), hairline borders (`rgba(148, 163, 184, 0.13)`), cyan (`#22d3ee`) & emerald (`#34d399`) accents, and custom dark-mode scrollbars (`--scrollbar-thumb: #24324b`).
- **Light Theme (Warm Alabaster & Deep Ink)**: Intentionally composed mineral-paper canvas (`#f5f6f8`), crisp white cards (`#ffffff`), obsidian ink (`#0d1321`), soft elevation shadows, and high-contrast WCAG AA status pills (`#065f46`, `#9f1239`, `#9a3412`, `#3730a3`).

## 3. Non-Binary Semantic Status System

Every status pairs a **distinct icon + plain-English label + semantic color** (never color alone, and never collapsing existence into "100% safe"):

| Backend State | User-Facing Label | Visual Tone | Meaning |
|---|---|---|---|
| `reported_malicious` | Reported Malicious | Crimson/Skull | Upstream security feed flagged package/version as malicious |
| `vulnerabilities.state === 'matched'` | Vulnerable | Rose/ShieldAlert | Exact version matches known OSV advisories |
| `registry.state === 'not_found_public'` | Not Found | Orange/AlertTriangle | Not found in public npm/PyPI registry |
| `registry.version_state === 'not_found'` | Version Missing | Orange/AlertTriangle | Package exists, exact version missing |
| `suspicious_indicator` / `unsupported` / `unknown` / `version_unresolved` | Needs Review | Indigo or Amber / HelpCircle | Range, external source, metadata warning, or incomplete check |
| `registry.state === 'exists'` (no matched advisories) | Found • No Known Issues | Emerald/CheckCircle2 | Listed on npm/PyPI with no matching OSV advisories (not a safety guarantee) |

## 4. Page-Specific Design Styles

- **Landing Page (`/`)**: Spatial UI, editorial typography, and lazy-loaded interactive WebGL 3D Dependency Network (`three`) with SVG fallback.
- **Overview (`/dashboard`)**: Asymmetric Bento Grid with a welcoming Get Started state before first scan (no empty `0` KPI cards).
- **New Scan (`/scanner`)**: Guided single-viewport layout with progressive disclosure (`Advanced Options` collapsed by default).
- **Scan Results (`/results`)**: Actionable security report integrating Package Results, Known Security Issues, Breakdowns, Exports, and the 5-step Evidence Storytelling Drawer.
- **Research & Analytics (`/research`)**: Scientific editorial layout isolating `B0`, `B0+`, `B1`, `H`, and `Pending Evaluation` artifacts from normal developer workflows.
- **Help & Guide (`/help`) & Settings (`/settings`)**: Minimal card layouts focused on beginner clarity and live functional diagnostics.
