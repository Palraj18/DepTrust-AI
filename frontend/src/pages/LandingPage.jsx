import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FlaskConical,
  GitBranch,
  Layers,
  Lock,
  ShieldAlert,
  Sparkles,
  Unlink,
} from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/Button';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { Badge } from '@/components/ui/Badge';
import { Magnetic, Reveal } from '@/components/ui/MotionPrimitives';
import { HeroDependencyShowcase } from '@/components/landing/HeroDependencyShowcase';
import { ScrollSupplyChainStory } from '@/components/landing/ScrollSupplyChainStory';
import { VerificationPipelineDemo } from '@/components/landing/VerificationPipelineDemo';
import { ResearchHighlightsSection } from '@/components/landing/ResearchHighlightsSection';

const MotionDiv = motion.div;

const AI_PROBLEMS = [
  {
    tag: '01 / UNREGISTERED PACKAGES',
    icon: AlertTriangle,
    tone: 'absent',
    title: 'Hallucinated & Slopsquatted Names',
    description:
      'Language models can plausibly invent library names that sound authoritative yet do not exist on npm or PyPI—or become targets for malicious actors to claim later.',
  },
  {
    tag: '02 / STALE TRAINING PINS',
    icon: ShieldAlert,
    tone: 'vuln',
    title: 'Outdated Versions Carrying CVEs',
    description:
      'Code completions frequently suggest pinned historical releases (e.g. lodash@4.17.20 or requests==2.19.1) whose exact versions match publicly documented OSV advisories.',
  },
  {
    tag: '03 / SILENT VERSION RANGES',
    icon: Unlink,
    tone: 'uncertain',
    title: 'Unresolved Caret & Tilde Constraints',
    description:
      'Ranges like ^18.0.0 leave resolved runtime dependencies unknown without a lockfile. DepTrust AI flags ranges as Needs Review instead of guessing a safe version.',
  },
];

const APP_CAPABILITIES = [
  {
    icon: Layers,
    title: 'Multi-Format Static Parsing',
    badge: 'In-Memory Only',
    description:
      'Inspects manual package lists, package.json, requirements.txt, pyproject.toml, Pipfile, Yarn/pnpm/uv/Poetry lockfile subsets, Python/JS/TS imports, ZIPs, and GitHub snapshots.',
  },
  {
    icon: GitBranch,
    title: 'Dependency Graph & CycloneDX 1.5',
    badge: 'Path Provenance',
    description:
      'Explores direct versus transitive declaration paths, cycle groups, upgrade boundary verification, and downloadable CycloneDX 1.5 SBOM artifacts.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Visual Report & Formula-Safe CSV',
    badge: 'Audit Ready',
    description:
      'Serves structured executive visual security previews alongside canonical JSON and CSV exports with spreadsheet formula-injection prefix escaping.',
  },
  {
    icon: Clock,
    title: 'Durable Background Queue & Isolation',
    badge: 'Private Account',
    description:
      'Run synchronous quick checks or durable background scans with live stage tracking, retry/cancel controls, and per-account scan isolation.',
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col overflow-x-clip bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <PublicHeader />

      <main className="flex-1">
        {/* 1. Cinematic Hero & Realistic 3D Intelligence Core */}
        <section className="relative overflow-hidden border-b border-[var(--border-subtle)] bg-spectral-mesh py-5 sm:py-9 lg:py-12">
          <div className="bg-aurora-layer pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="mask-grid-fade pointer-events-none absolute inset-0 opacity-65" aria-hidden="true" />
          <div className="noise-overlay pointer-events-none absolute inset-0" aria-hidden="true" />

          <div className="relative z-10 mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8">
            <div className="grid gap-7 sm:gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
              <div className="lg:col-span-6 space-y-4 sm:space-y-5">
                <MotionDiv
                  initial={{ opacity: 0.7, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32 }}
                  className="inline-flex max-w-full items-center gap-2 rounded-full border border-[var(--accent-primary)]/30 bg-[var(--bg-surface)]/85 px-3 py-1 text-[11px] sm:text-xs text-[var(--text-secondary)] backdrop-blur-md shadow-xs"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                  <span className="leading-snug">Explainable Dependency Verification for AI-Generated Code</span>
                </MotionDiv>

                <MotionDiv
                  initial={{ opacity: 0.7, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.38, delay: 0.04 }}
                >
                  <h1 className="font-display text-[clamp(1.78rem,3.85vw,3.55rem)] font-bold tracking-[-0.035em] text-[var(--text-primary)] leading-[1.08]">
                    Know what your code is{' '}
                    <span className="bg-gradient-to-r from-[var(--accent-primary)] via-[var(--accent-secondary)] to-[var(--accent-ice)] bg-clip-text text-transparent">
                      actually installing.
                    </span>
                  </h1>
                </MotionDiv>

                <p className="max-w-xl text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                  AI coding assistants can hallucinate unregistered packages or suggest outdated pins
                  carrying known security flaws.{' '}
                  <strong className="text-[var(--text-primary)]">DepTrust AI</strong> verifies public
                  npm and PyPI registries alongside exact-version OSV advisories statically—never executing code.
                </p>

                <div className="flex flex-col min-[420px]:flex-row min-[420px]:flex-wrap items-stretch min-[420px]:items-center gap-2.5 pt-1">
                  <Magnetic strength={0.12}>
                    <Button asChild size="lg" className="w-full min-[420px]:w-auto rounded-full px-5">
                      <Link to="/scanner">
                        Scan Your Packages
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </Button>
                  </Magnetic>
                  <Button
                    asChild
                    variant="outline"
                    size="lg"
                    className="w-full min-[420px]:w-auto rounded-full px-4 bg-[var(--bg-surface)]/75 backdrop-blur-md"
                  >
                    <Link to="/research">Explore Research Observatory</Link>
                  </Button>
                  <Button asChild variant="ghost" size="sm" className="rounded-full self-start min-[420px]:self-center">
                    <Link to="/help">How to Read Results</Link>
                  </Button>
                </div>

                <div className="flex items-start gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/65 px-3.5 py-2.5 text-xs text-[var(--text-secondary)] max-w-xl backdrop-blur-sm">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Static analysis only. Public registry existence never implies 100% safety, and
                    network errors stay clearly separated from missing packages.
                  </span>
                </div>
              </div>

              <MotionDiv
                initial={{ opacity: 0.75, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.45, delay: 0.08 }}
                className="lg:col-span-6"
              >
                <HeroDependencyShowcase />
              </MotionDiv>
            </div>
          </div>
        </section>

        {/* 2. The Problem with AI-Generated Dependencies */}
        <section id="the-problem" className="scroll-mt-20 sm:scroll-mt-24 mx-auto max-w-7xl px-3.5 py-10 sm:px-6 lg:px-8 lg:py-16">
          <Reveal className="mb-8 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl space-y-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                00 // Supply-Chain Threat Surface
              </span>
              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight">
                Why AI-assisted installs require independent proof.
              </h2>
            </div>
            <p className="max-w-md text-xs sm:text-sm text-[var(--text-secondary)]">
              Code generators optimize token plausibility—not package registry ownership or CVE advisories.
            </p>
          </Reveal>

          <div className="grid gap-5 md:grid-cols-3">
            {AI_PROBLEMS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.tag} delay={idx * 0.05}>
                  <SpotlightCard tilt className="h-full p-6 space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] tracking-wider text-[var(--text-muted)]">
                        {item.tag}
                      </span>
                      <Badge tone={item.tone}>
                        <Icon className="h-3 w-3" aria-hidden="true" />
                        Risk Pattern
                      </Badge>
                    </div>
                    <h3 className="font-display text-base sm:text-lg font-semibold text-[var(--text-primary)]">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)]">
                      {item.description}
                    </p>
                  </SpotlightCard>
                </Reveal>
              );
            })}
          </div>
        </section>

        {/* 3. Interactive Eight-Stage Verification Pipeline */}
        <ScrollSupplyChainStory />

        {/* 4. Supported npm and PyPI Ecosystems */}
        <section id="ecosystems" className="scroll-mt-20 sm:scroll-mt-24 mx-auto max-w-7xl px-3.5 py-10 sm:px-6 lg:px-8 lg:py-14">
          <div className="grid gap-6 lg:grid-cols-12 bento-container">
            <SpotlightCard tilt className="lg:col-span-7 p-6 sm:p-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
                  Supported Package Ecosystems
                </h2>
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

            <SpotlightCard liquid beam className="lg:col-span-5 p-6 sm:p-7 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-400 border border-emerald-500/25">
                  <Lock className="h-4 w-4" aria-hidden="true" />
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
                  Safe & Transparent by Design
                </h2>
                <ul className="space-y-2 text-xs sm:text-sm text-[var(--text-secondary)]">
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
                  <Link to="/help">Beginner’s Guide</Link>
                </Button>
              </div>
            </SpotlightCard>
          </div>
        </section>

        {/* 5. Interactive Dependency Verification Demonstration */}
        <section id="pipeline" className="scroll-mt-20 sm:scroll-mt-24 border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]/45">
          <div className="mx-auto max-w-7xl px-3.5 py-10 sm:px-6 lg:px-8 lg:py-16 grid gap-8 lg:grid-cols-12 lg:items-start">
            <Reveal className="lg:col-span-7">
              <VerificationPipelineDemo />
            </Reveal>

            <div className="lg:col-span-5 space-y-4">
              <Reveal className="space-y-2">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                  02 // Non-Binary Verification Proof
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  Inspect Every HTTP Check & Evidence Digest
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                  DepTrust AI never reduces complex supply-chain states into a misleading binary “Safe / Unsafe” score. Every declaration preserves its exact evidence provenance, verification timestamp, SHA-256 response digest, and explicit unresolved gaps.
                </p>
              </Reveal>

              <SpotlightCard glass className="p-5 space-y-3 text-xs text-[var(--text-secondary)]">
                <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                  <FlaskConical className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                  Rule Engine Precedence
                </div>
                <p className="leading-relaxed">
                  Corroborated registry lookup and exact-version OSV advisories always take top priority over auxiliary ML naming signals. Absence from a public directory triggers cautious review rather than claiming guaranteed AI authorship.
                </p>
              </SpotlightCard>
            </div>
          </div>
        </section>

        {/* 6 & 7. Explainable AI (SHAP) + Genuine Research Evidence */}
        <ResearchHighlightsSection />

        {/* 8. Application Capabilities Bento Grid */}
        <section id="capabilities" className="scroll-mt-20 sm:scroll-mt-24 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/35">
          <div className="mx-auto max-w-7xl px-3.5 py-10 sm:px-6 lg:px-8 lg:py-16 space-y-8">
            <Reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="max-w-2xl space-y-1.5">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                  04 // Workbench Capabilities
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  Built for developers, security teams, and academic auditability.
                </h2>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link to="/dashboard">Open Workspace Overview</Link>
              </Button>
            </Reveal>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {APP_CAPABILITIES.map((cap, idx) => {
                const Icon = cap.icon;
                return (
                  <Reveal key={cap.title} delay={idx * 0.04}>
                    <SpotlightCard tilt className="h-full p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-primary)]/25 p-2.5 text-[var(--accent-primary)]">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                          {cap.badge}
                        </span>
                      </div>
                      <h3 className="font-display text-sm sm:text-base font-semibold text-[var(--text-primary)]">
                        {cap.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                        {cap.description}
                      </p>
                    </SpotlightCard>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* 9. Final Cinematic Call to Action */}
        <section className="mx-auto max-w-7xl px-3.5 py-10 sm:px-6 lg:px-8 lg:py-16">
          <SpotlightCard liquid beam className="p-6 sm:p-12 text-center space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-primary)]/35 bg-[var(--accent-soft)] px-3.5 py-1 font-mono text-[11px] uppercase tracking-wider text-[var(--accent-primary)]">
              Ready to Inspect Your Project
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight max-w-2xl mx-auto">
              Verify every dependency before your next install.
            </h2>
            <p className="max-w-xl mx-auto text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              Submit manual package lists, manifests, lockfiles, source files, ZIP archives, or public
              GitHub repositories—completely static, fast, and transparent.
            </p>
            <div className="flex flex-col min-[420px]:flex-row min-[420px]:flex-wrap items-stretch min-[420px]:items-center justify-center gap-3 pt-1">
              <Magnetic strength={0.12}>
                <Button asChild size="lg" className="w-full min-[420px]:w-auto rounded-full px-5 sm:px-7">
                  <Link to="/scanner">
                    Launch Scan Studio
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </Magnetic>
              <Button asChild variant="outline" size="lg" className="w-full min-[420px]:w-auto rounded-full">
                <Link to="/research">Inspect Research Observatory</Link>
              </Button>
            </div>
          </SpotlightCard>
        </section>
      </main>

      {/* 10. Premium Footer */}
      <Footer />
    </div>
  );
}
