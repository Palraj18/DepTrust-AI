import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Bot,
  FileCode2,
  Database,
  Lock,
  ShieldAlert,
  Sparkles,
  Scale,
  CheckCircle2,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/utils/cn';

const MotionDiv = motion.div;

const STORY_STAGES = [
  {
    id: 'ai-code',
    step: '01',
    icon: Bot,
    title: 'AI generates code & installs',
    subtitle: 'LLM coding assistants autocomplete imports or install commands from probability, not live registries.',
    badge: 'Source Trigger',
    tone: 'uncertain',
    code: `# Assistant-suggested snippet (not executed)\nimport fast_json_schema\npip_install = "ai-fast-utils==1.0.0"\nfrom requests import get  # pinned to ==2.19.1`,
    trace: ['No package installer executed', 'Captured snippet safely in memory'],
  },
  {
    id: 'extract',
    step: '02',
    icon: FileCode2,
    title: 'Bounded static dependency extraction',
    subtitle: 'DepTrust AI parses manifests, lockfiles, and Python/JS/TS imports in memory with strict safety caps.',
    badge: 'Static AST / Parser',
    tone: 'exists',
    code: `Parsed 3 dependency specifiers:\n  1. PyPI  ai-fast-utils == 1.0.0\n  2. PyPI  requests == 2.19.1\n  3. npm   react @ ^18.0.0`,
    trace: ['Normalized package names', 'Preserved exact vs range constraints'],
  },
  {
    id: 'registry',
    step: '03',
    icon: Database,
    title: 'Corroborated public registry verification',
    subtitle: 'Queries official npm and PyPI metadata APIs to separate real packages, corroborated absences, and timeouts.',
    badge: 'Registry Probe',
    tone: 'absent',
    code: `GET pypi.org/pypi/ai-fast-utils/json  -> 404 (corroborated x2)\nControl probe (pypi.org/pypi/pip/json) -> 200 OK\nOutcome: not_found_public`,
    trace: ['Double 404 + control lookup prevents false alarms', 'Timeouts stay Needs Review'],
  },
  {
    id: 'versions',
    step: '04',
    icon: Lock,
    title: 'Exact-version pins vs unresolved ranges',
    subtitle: 'Exact pins undergo advisory checks. Floating ranges (^18.0.0) stay honestly flagged as Needs Review.',
    badge: 'Constraint Guard',
    tone: 'uncertain',
    code: `requests==2.19.1 -> version_exists: true  -> run OSV\nreact@^18.0.0    -> version_unresolved  -> skip guess`,
    trace: ['Never assumes "latest" is safe', 'Lockfile pins resolve exact vulnerability trees'],
  },
  {
    id: 'osv',
    step: '05',
    icon: ShieldAlert,
    title: 'Exact-version OSV advisory matching',
    subtitle: 'Matches exact resolved versions against the Open Source Vulnerabilities database with SHA-256 response digests.',
    badge: 'Vulnerability Scan',
    tone: 'vuln',
    code: `POST api.osv.dev/v1/query { package: "requests", version: "2.19.1" }\nMatched 5 advisories (including GHSA-x84v-xcm2-53pg)\nFixed boundary surfaced from upstream record`,
    trace: ['Registry presence ≠ safety', 'Fix guidance comes directly from advisory data'],
  },
  {
    id: 'ml',
    step: '06',
    icon: Sparkles,
    title: 'Active synthetic-naming Random Forest',
    subtitle: 'Complements rule verification with an auxiliary lexical/registry classifier strictly bounded to synthetic naming patterns.',
    badge: 'Auxiliary ML',
    tone: 'suspicious',
    code: `Model: synthetic-naming-v1 (Random Forest)\nFeatures: lexical entropy, hyphenation, token rarity\nBoundary: auxiliary naming risk signal only`,
    trace: ['Does not claim proven AI authorship', 'Isolated from Phase 9/9.1 research previews'],
  },
  {
    id: 'shap',
    step: '07',
    icon: Scale,
    title: 'Genuine SHAP factor attribution',
    subtitle: 'Inspect exact positive and negative feature contributions explaining why the auxiliary score shifted.',
    badge: 'Explainable AI',
    tone: 'exists',
    code: `Base expectation: 0.412\n+ token_rarity_score:   +0.194\n+ segment_prefix_ai:    +0.141\n- registry_control_ok:  -0.022`,
    trace: ['Zero post-hoc guesswork', 'Full feature provenance recorded'],
  },
  {
    id: 'clarity',
    step: '08',
    icon: CheckCircle2,
    title: 'Understandable findings & exports',
    subtitle: 'Delivers plain-English next steps alongside dependency graphs, printable reports, CycloneDX SBOM, JSON, and CSV.',
    badge: 'Actionable Output',
    tone: 'exists',
    code: `Triage Summary Ready:\n  • Replace unregistered ai-fast-utils@1.0.0\n  • Upgrade requests past fixed advisory boundary\n  • Pin react@^18.0.0 via package-lock.json`,
    trace: ['Readable by first-time developers', 'Auditable by security researchers'],
  },
];

export function ScrollSupplyChainStory() {
  const [activeIndex, setActiveIndex] = useState(0);
  const stepRefs = useRef([]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idx = Number(entry.target.getAttribute('data-stage-index'));
            if (!Number.isNaN(idx)) setActiveIndex(idx);
          }
        });
      },
      { rootMargin: '-32% 0px -48% 0px', threshold: 0.1 }
    );

    stepRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  const current = STORY_STAGES[activeIndex] || STORY_STAGES[0];
  const CurrentIcon = current.icon;

  return (
    <section id="how-it-works" className="scroll-mt-20 sm:scroll-mt-24 mx-auto max-w-7xl px-3.5 py-10 sm:px-6 lg:px-8 lg:py-16">
      <div className="mb-8 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-primary)]/30 bg-[var(--accent-soft)] px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-[var(--accent-primary)]">
            01 // Interactive Architecture Walk-Through
          </div>
          <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)] leading-[1.1]">
            Eight verifiable stages from prompt to proof.
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="uncertain">Illustrative Demonstration</Badge>
          <span className="font-mono text-xs text-[var(--text-muted)]">
            Scroll or select a stage
          </span>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-6 space-y-3">
          {STORY_STAGES.map((stage, idx) => {
            const Icon = stage.icon;
            const active = idx === activeIndex;
            return (
              <button
                key={stage.id}
                ref={(el) => {
                  stepRefs.current[idx] = el;
                }}
                data-stage-index={idx}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={cn(
                  'group flex w-full items-start gap-4 rounded-2xl border p-4 sm:p-5 text-left transition-all duration-200 cursor-pointer',
                  active
                    ? 'border-[var(--accent-primary)]/45 bg-[var(--bg-surface)] shadow-[0_12px_32px_-16px_oklch(0.65_0.2_285/0.35)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 hover:bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                )}
              >
                <div
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border font-mono text-xs font-bold transition-colors',
                    active
                      ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-muted)]'
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      Stage {stage.step}
                    </span>
                    <span className="font-mono text-[10px] text-[var(--accent-primary)]">
                      {stage.badge}
                    </span>
                  </div>
                  <h3 className="font-display text-sm sm:text-base font-semibold text-[var(--text-primary)]">
                    {stage.title}
                  </h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)]">
                    {stage.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-6 lg:sticky lg:top-24">
          <div className="surface-liquid border-beam rounded-3xl p-5 sm:p-7 space-y-5 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)] border border-[var(--accent-primary)]/30">
                  <CurrentIcon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
                    Illustrative Demonstration • Stage {current.step} / 08
                  </p>
                  <h3 className="font-display text-sm sm:text-base font-semibold text-[var(--text-primary)]">
                    {current.title}
                  </h3>
                </div>
              </div>
              <Badge tone={current.tone}>{current.badge}</Badge>
            </div>

            <MotionDiv
              key={current.id}
              initial={{ opacity: 0.55, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24 }}
              className="space-y-4"
            >
              <div className="overflow-x-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-obsidian)]/90 p-4 font-mono text-xs leading-relaxed text-[var(--text-primary)]">
                <pre className="whitespace-pre-wrap break-words">{current.code}</pre>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {current.trace.map((note) => (
                  <div
                    key={note}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/70 px-3.5 py-2.5 text-xs text-[var(--text-secondary)]"
                  >
                    <span className="font-mono text-[var(--accent-primary)] mr-1.5">→</span>
                    {note}
                  </div>
                ))}
              </div>
            </MotionDiv>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-[11px] font-mono text-[var(--text-muted)]">
              <span>Live verification uses real public APIs</span>
              <span>Static analysis only</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
