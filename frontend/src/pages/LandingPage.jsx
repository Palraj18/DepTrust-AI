import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  GitBranch,
  Layers,
  Lock,
  Sparkles,
} from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/Button';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { Badge } from '@/components/ui/Badge';
import { Magnetic, Reveal } from '@/components/ui/MotionPrimitives';
import { HeroDependencyCanvas, HeroDependencyHUD } from '@/components/landing/HeroDependencyShowcase';
import { ScrollSupplyChainStory } from '@/components/landing/ScrollSupplyChainStory';
import { VerificationPipelineDemo } from '@/components/landing/VerificationPipelineDemo';

const MotionDiv = motion.div;

const CAPABILITIES = [
  {
    icon: Layers,
    title: 'Multi-Format Static Parsing',
    description:
      'Parses package.json, requirements.txt, pyproject.toml, Pipfile, npm/Yarn/pnpm/Poetry/uv lockfile subsets, and Python/JS/TS imports safely in memory.',
  },
  {
    icon: GitBranch,
    title: 'Dependency Graph & SBOM',
    description:
      'Visualizes direct versus transitive declaration paths, cycle groups, version compatibility observations, and CycloneDX 1.5 SBOM downloads.',
  },
  {
    icon: FlaskConical,
    title: 'Explainable AI & Research Separation',
    description:
      'Keeps active synthetic-naming Random Forest + genuine SHAP explanations strictly separate from experimental Phase 9 and Phase 9.1 previews.',
  },
];

export function LandingPage() {
  const [selectedNodeId, setSelectedNodeId] = useState('lodash');

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <PublicHeader />

      <main className="flex-1">
        {/* Full-Bleed WebGL Spatial Stage + Editorial Typography Hero */}
        <section className="relative -mt-14 sm:-mt-16 overflow-hidden border-b border-[var(--border-subtle)] bg-spectral-mesh pt-24 pb-10 sm:pt-28 sm:pb-14">
          <div className="noise-overlay pointer-events-none absolute inset-0" aria-hidden="true" />

          {/* Interactive 3D Canvas Layer */}
          <div className="pointer-events-auto absolute inset-y-0 right-0 left-0 lg:left-[26%] opacity-85 lg:opacity-100 mask-radial-fade">
            <HeroDependencyCanvas
              selectedId={selectedNodeId}
              onSelectNode={setSelectedNodeId}
              fullBleed
            />
          </div>

          {/* Radial legibility veil so editorial text always commands high contrast */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[var(--bg-canvas)]/92 via-[var(--bg-canvas)]/65 to-transparent"
          />

          <div className="relative z-10 mx-auto flex min-h-[76vh] max-w-7xl flex-col justify-between gap-10 px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl space-y-6 pt-4 sm:pt-8">
              <MotionDiv
                initial={{ opacity: 0.5, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-primary)]/35 bg-[var(--bg-surface)]/80 px-3.5 py-1.5 text-xs text-[var(--text-secondary)] backdrop-blur-md shadow-sm"
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>Explainable Dependency Verification for AI-Generated Code</span>
              </MotionDiv>

              <MotionDiv
                initial={{ opacity: 0.5, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.05 }}
              >
                <h1 className="font-editorial text-[clamp(2.35rem,6vw,5rem)] font-extrabold tracking-[-0.04em] text-[var(--text-primary)] leading-[0.98]">
                  Know what your code is{' '}
                  <span className="bg-gradient-to-r from-[var(--accent-primary)] via-[var(--accent-secondary)] to-[var(--accent-ice)] bg-clip-text text-transparent">
                    actually installing.
                  </span>
                </h1>
              </MotionDiv>

              <p className="max-w-xl text-sm sm:text-lg text-[var(--text-secondary)] leading-relaxed">
                AI coding assistants can hallucinate unregistered packages or suggest outdated pins
                carrying real vulnerabilities. <strong className="text-[var(--text-primary)]">DepTrust AI</strong>{' '}
                checks public registries and exact-version OSV advisories statically—never executing code.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Magnetic strength={0.14}>
                  <Button asChild size="lg" className="rounded-full px-7">
                    <Link to="/scanner">
                      Scan Your Packages
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </Magnetic>
                <Button asChild variant="outline" size="lg" className="rounded-full bg-[var(--bg-surface)]/65 backdrop-blur-md">
                  <Link to="/research">Explore Research Observatory</Link>
                </Button>
                <Button asChild variant="ghost" size="lg" className="rounded-full">
                  <Link to="/help">How to Read Results</Link>
                </Button>
              </div>

              <p className="flex items-start gap-2 text-xs text-[var(--text-muted)] max-w-lg">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Static analysis only. Public registry existence never proves safety, and network errors
                  stay clearly separated from missing packages.
                </span>
              </p>
            </div>

            {/* Bottom Floating Telemetry HUD */}
            <MotionDiv
              initial={{ opacity: 0.7, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.12 }}
              className="w-full"
            >
              <HeroDependencyHUD
                selectedId={selectedNodeId}
                onSelectNode={setSelectedNodeId}
              />
            </MotionDiv>
          </div>
        </section>

        {/* 8-Stage Sticky Scroll Narrative */}
        <ScrollSupplyChainStory />

        {/* Interactive Verification Pipeline + Product Capabilities */}
        <section id="pipeline" className="border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]/45">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-12 lg:items-start">
            <Reveal className="lg:col-span-7">
              <VerificationPipelineDemo />
            </Reveal>

            <div className="lg:col-span-5 space-y-5">
              <Reveal className="space-y-2">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                  02 // Evidence & Traceability
                </span>
                <h2 className="font-editorial text-2xl sm:text-3xl font-bold tracking-tight">
                  Honest, Inspectable Verification
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                  Every finding records its source HTTP status, verification timestamp, SHA-256 response
                  digest, and explicit capability boundaries.
                </p>
              </Reveal>

              <div className="space-y-3">
                {CAPABILITIES.map((cap, idx) => {
                  const Icon = cap.icon;
                  return (
                    <Reveal key={cap.title} delay={idx * 0.05}>
                      <SpotlightCard className="p-4 flex items-start gap-3.5">
                        <div className="rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-primary)]/25 p-2.5 text-[var(--accent-primary)] shrink-0">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <div className="space-y-1">
                          <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                            {cap.title}
                          </h3>
                          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                            {cap.description}
                          </p>
                        </div>
                      </SpotlightCard>
                    </Reveal>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Supported Ecosystems & Privacy Bento */}
        <section id="ecosystems" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-12 bento-container">
            <SpotlightCard className="lg:col-span-7 p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-editorial text-2xl font-bold">Supported Package Ecosystems</h2>
                <div className="flex gap-2">
                  <Badge tone="exists">npm (JavaScript)</Badge>
                  <Badge tone="exists">PyPI (Python)</Badge>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                Checks direct and supported lockfile dependencies from manual lists,{' '}
                <code className="font-mono text-[var(--text-primary)]">package.json</code>,{' '}
                <code className="font-mono text-[var(--text-primary)]">requirements.txt</code>,{' '}
                <code className="font-mono text-[var(--text-primary)]">pyproject.toml</code>, Yarn/pnpm/uv lockfiles,
                source imports, and public GitHub snapshots without ever running an installer.
              </p>
              <div className="grid gap-3.5 sm:grid-cols-2 text-xs">
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/65 p-4 space-y-1.5">
                  <p className="font-semibold text-[var(--text-primary)]">Exact Versions vs. Ranges</p>
                  <p className="text-[var(--text-secondary)] leading-relaxed">
                    Exact pins (like <code className="font-mono">4.17.20</code>) are checked for known
                    security issues. Ranges (like <code className="font-mono">^18.0.0</code>) stay flagged
                    as <strong>Needs Review</strong> rather than guessing a version.
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/65 p-4 space-y-1.5">
                  <p className="font-semibold text-[var(--text-primary)]">Missing vs. Network Error</p>
                  <p className="text-[var(--text-secondary)] leading-relaxed">
                    A package is only marked <strong>Not Found</strong> after corroborated checks. Timeouts
                    or network issues stay honestly marked <strong>Needs Review</strong>.
                  </p>
                </div>
              </div>
            </SpotlightCard>

            <SpotlightCard liquid beam className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-400 border border-emerald-500/25">
                  <Lock className="h-4 w-4" aria-hidden="true" />
                </div>
                <h2 className="font-editorial text-2xl font-bold">Safe & Transparent by Design</h2>
                <ul className="space-y-2.5 text-xs sm:text-sm text-[var(--text-secondary)]">
                  <li>• Uploaded files are hashed in memory and never executed or installed.</li>
                  <li>• Only package names and versions are sent to public npm, PyPI, and OSV APIs.</li>
                  <li>• Active scan-time ML (`synthetic-naming-v1`) stays separate from research previews.</li>
                </ul>
              </div>
              <div className="pt-2 flex flex-wrap gap-2.5">
                <Button asChild size="sm">
                  <Link to="/scanner">
                    Try Example Scan
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link to="/research">Research Observatory</Link>
                </Button>
              </div>
            </SpotlightCard>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
