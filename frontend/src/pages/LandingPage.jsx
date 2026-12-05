import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  FileCode2,
  FlaskConical,
  GitBranch,
  Layers,
  Lock,
  PackageCheck,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/Button';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { Badge } from '@/components/ui/Badge';
import { Reveal } from '@/components/ui/MotionPrimitives';
import { HeroDependencyShowcase } from '@/components/landing/HeroDependencyShowcase';
import { VerificationPipelineDemo } from '@/components/landing/VerificationPipelineDemo';

const MotionDiv = motion.div;

const STEPS = [
  {
    number: '01',
    icon: FileCode2,
    title: 'Submit manifests, lockfiles, or code',
    description:
      'Enter package lists manually, paste manifests or Python/JS/TS source, upload a ZIP archive, or point to a public GitHub repository.',
  },
  {
    number: '02',
    icon: PackageCheck,
    title: 'Query real registries & exact advisories',
    description:
      'Checks whether packages and exact pins exist on npm or PyPI, queries OSV for known vulnerabilities, and preserves uncertainty explicitly.',
  },
  {
    number: '03',
    icon: ShieldAlert,
    title: 'Inspect evidence, graph & SHAP output',
    description:
      'Explore interactive dependency trees, verified upgrade boundaries, rule-engine attribution, and CycloneDX SBOM / JSON / CSV exports.',
  },
];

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
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <PublicHeader />

      <main className="flex-1">
        {/* Spatial Editorial + 3D Hero */}
        <section className="relative overflow-hidden border-b border-[var(--border-subtle)] bg-spatial-grid">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
              <MotionDiv
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
                className="lg:col-span-6 space-y-6"
              >
                <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 px-3 py-1 text-xs text-[var(--text-secondary)] shadow-xs">
                  <Sparkles className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                  <span>Explainable Dependency Verification for AI-Generated Code</span>
                </div>

                <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)] leading-[1.06]">
                  Know what your code is{' '}
                  <span className="text-cyan-700 dark:text-cyan-400">actually installing.</span>
                </h1>

                <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-xl">
                  AI coding assistants can hallucinate non-existent packages or recommend outdated
                  versions with known security flaws. <strong>DepTrust AI</strong> verifies public
                  registries and exact-version advisories without running untrusted code.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button asChild size="lg" className="shadow-md">
                    <Link to="/scanner">
                      Scan Your Packages
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="lg">
                    <Link to="/research">Explore Research Observatory</Link>
                  </Button>
                  <Button asChild variant="ghost" size="lg">
                    <Link to="/help">How to Read Results</Link>
                  </Button>
                </div>

                <p className="flex items-start gap-2 text-xs text-[var(--text-muted)] max-w-lg pt-1">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Zero code execution. Finding a package in a public directory never guarantees it is
                    100% safe, and missing packages stay separated from network timeouts.
                  </span>
                </p>
              </MotionDiv>

              <MotionDiv
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4, delay: 0.08 }}
                className="lg:col-span-6"
              >
                <HeroDependencyShowcase />
              </MotionDiv>
            </div>
          </div>
        </section>

        {/* 3-Step How It Works */}
        <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <Reveal className="mb-8 max-w-2xl space-y-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-800 dark:text-cyan-400">
              Workflow
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              How It Works
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Built for everyday developers and academic security evaluation—plain-English triage
              backed by verbatim evidence.
            </p>
          </Reveal>

          <div className="grid gap-5 md:grid-cols-3">
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              return (
                <Reveal key={step.number} delay={index * 0.05}>
                  <SpotlightCard className="h-full p-6 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/12 text-cyan-800 dark:text-cyan-400 border border-cyan-500/20">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="font-mono text-xs font-semibold text-[var(--text-muted)]">
                        STEP {step.number}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                      {step.title}
                    </h3>
                    <p className="text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)]">
                      {step.description}
                    </p>
                  </SpotlightCard>
                </Reveal>
              );
            })}
          </div>
        </section>

        {/* Interactive Verification Pipeline + Product Capabilities */}
        <section id="pipeline" className="border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]/45">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 grid gap-8 lg:grid-cols-12 lg:items-start">
            <Reveal className="lg:col-span-7">
              <VerificationPipelineDemo />
            </Reveal>

            <div className="lg:col-span-5 space-y-4">
              <Reveal className="space-y-1.5">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-800 dark:text-cyan-400">
                  Capabilities
                </span>
                <h2 className="font-display text-2xl font-bold tracking-tight">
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
                        <div className="rounded-xl bg-cyan-500/10 border border-cyan-500/20 p-2.5 text-cyan-800 dark:text-cyan-400 shrink-0">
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

        {/* Supported Packages, Research Transparency & Privacy */}
        <section id="ecosystems" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-12">
            <SpotlightCard className="lg:col-span-7 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold">Supported Package Ecosystems</h2>
                <div className="flex gap-2">
                  <Badge tone="exists">npm (JavaScript)</Badge>
                  <Badge tone="exists">PyPI (Python)</Badge>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                Checks direct and supported lockfile dependencies from manual lists,{' '}
                <code className="font-mono">package.json</code>, <code className="font-mono">requirements.txt</code>,{' '}
                <code className="font-mono">pyproject.toml</code>, Yarn/pnpm/uv lockfiles, source imports,
                and public GitHub snapshots without ever running an installer.
              </p>
              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/65 p-3.5 space-y-1">
                  <p className="font-semibold text-[var(--text-primary)]">Exact Versions vs. Ranges</p>
                  <p className="text-[var(--text-secondary)]">
                    Exact pins (like <code className="font-mono">4.17.20</code>) are checked for known
                    security issues. Ranges (like <code className="font-mono">^18.0.0</code>) are flagged
                    as <strong>Needs Review</strong> rather than guessing a version.
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/65 p-3.5 space-y-1">
                  <p className="font-semibold text-[var(--text-primary)]">Missing vs. Network Error</p>
                  <p className="text-[var(--text-secondary)]">
                    A package is only marked <strong>Not Found</strong> after corroborated checks. Timeouts
                    or network issues stay honestly marked <strong>Needs Review</strong>.
                  </p>
                </div>
              </div>
            </SpotlightCard>

            <SpotlightCard liquid className="lg:col-span-5 p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  <Lock className="h-4 w-4" aria-hidden="true" />
                </div>
                <h2 className="font-display text-xl font-bold">Safe & Transparent by Design</h2>
                <ul className="space-y-2 text-xs text-[var(--text-secondary)]">
                  <li>• Uploaded files are hashed in memory and never executed or installed.</li>
                  <li>• Only package names and versions are sent to public npm, PyPI, and OSV APIs.</li>
                  <li>• Active scan-time ML (`synthetic-naming-v1`) stays separate from research previews.</li>
                </ul>
              </div>
              <div className="pt-2 flex flex-wrap gap-2">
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
