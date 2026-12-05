import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, FlaskConical, Scale, ShieldCheck } from 'lucide-react';
import { fetchResearchSummary } from '@/api/research';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { Badge, NeutralPill } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';

const LazyShapWaterfall = lazy(() => import('@/components/charts/ShapWaterfall'));

const ILLUSTRATIVE_SHAP = {
  base_value: 0.41,
  model_output: 0.74,
  final_probability: 0.74,
  scale: 'probability',
  contributions: [
    { feature: 'lexical__synthetic_token_ratio', value: 0.68, contribution: 0.19 },
    { feature: 'lexical__hyphen_prefix_ai', value: 1.0, contribution: 0.14 },
    { feature: 'lexical__char_entropy', value: 3.41, contribution: 0.08 },
    { feature: 'lexical__length_norm', value: 0.42, contribution: -0.05 },
    { feature: 'characters__std_suffix', value: 0.0, contribution: -0.03 },
    { feature: 'lexical__digit_count', value: 0.0, contribution: -0.02 },
  ],
};

export function ResearchHighlightsSection() {
  const researchQuery = useQuery({
    queryKey: ['landing-research-summary'],
    queryFn: fetchResearchSummary,
    staleTime: 300000,
    retry: false,
  });

  const data = researchQuery.data;
  const available = data?.availability === 'available';

  return (
    <section id="explainable-research" className="scroll-mt-20 sm:scroll-mt-24 mx-auto max-w-7xl px-3.5 py-10 sm:px-6 lg:px-8 lg:py-16 space-y-10">
      {/* 6. Explainable AI & Interactive SHAP Attribution Showcase */}
      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-primary)]/30 bg-[var(--accent-soft)] px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-[var(--accent-primary)]">
            03 // Explainable AI & SHAP Attribution
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Every ML score is decomposed factor by factor.
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
            When Hybrid mode includes the active <code className="font-mono text-[var(--text-primary)]">synthetic-naming-v1</code>{' '}
            Random Forest naming classifier, DepTrust AI computes genuine TreeExplainer SHAP values—never
            post-hoc guessing—and always keeps naming heuristics subordinate to verified registry & OSV evidence.
          </p>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/55 p-4 space-y-2 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
              <Scale className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              Strict Model-Role Separation
            </div>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              Active scan inference uses only <code className="font-mono">synthetic-naming-v1</code>.
              Experimental Phase 9 (Calibrated LR) and Phase 9.1 (PyPI Extra Trees) remain isolated in the
              Research Observatory and never score user scans.
            </p>
          </div>
        </div>

        <SpotlightCard liquid beam className="lg:col-span-7 p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Illustrative SHAP Trace • Package: ai-helper-x
              </p>
              <h3 className="font-display text-sm sm:text-base font-semibold text-[var(--text-primary)]">
                Interactive Factor Waterfall Preview
              </h3>
            </div>
            <Badge tone="uncertain">Illustrative Demonstration</Badge>
          </div>

          <Suspense fallback={<Skeleton className="h-56" />}>
            <LazyShapWaterfall explanation={ILLUSTRATIVE_SHAP} />
          </Suspense>
        </SpotlightCard>
      </div>

      {/* 7. Genuine Audited Research Evidence (Zero Fabricated Numbers) */}
      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/75 p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--accent-primary)]">
              <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
              Genuine Audited Research Artifacts
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Reproducible Experiments & Explicit Boundaries
            </h2>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/research">
              Open Full Research Observatory
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>

        {researchQuery.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        ) : available ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SpotlightCard tilt className="p-4 space-y-1.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Dataset Audit
              </span>
              <p className="font-display text-2xl font-bold font-mono tabular-nums">
                {data.dataset.source_records.toLocaleString()}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Audited source records ({data.dataset.unique_canonical_candidates.toLocaleString()} distinct candidates)
              </p>
            </SpotlightCard>

            <SpotlightCard tilt className="p-4 space-y-1.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Controlled Verification
              </span>
              <p className="font-display text-2xl font-bold font-mono tabular-nums text-teal-400">
                {data.controls.passed}/{data.controls.checks}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Deterministic verification checks passed across {data.controls.evidence_states} states
              </p>
            </SpotlightCard>

            <SpotlightCard tilt className="p-4 space-y-1.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Active Scan RF Scope
              </span>
              <div className="pt-0.5">
                <NeutralPill>synthetic-naming-v1</NeutralPill>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Held-out synthetic naming benchmark preserved cleanly alongside explicit domain limits
              </p>
            </SpotlightCard>

            <SpotlightCard tilt className="p-4 space-y-1.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Historical Classifier
              </span>
              <Badge tone="absent">Withheld Honestly</Badge>
              <p className="text-xs text-[var(--text-secondary)]">
                Historical corpora lack independent split support; no synthetic score is disguised as real accuracy
              </p>
            </SpotlightCard>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/50 p-5 text-xs text-[var(--text-secondary)]">
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-[var(--accent-primary)] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold text-[var(--text-primary)]">
                  Live Research Metrics Displayed Only From Verified Backend Artifacts
                </p>
                <p>
                  DepTrust AI never hardcodes placeholder accuracy numbers. Start the FastAPI service or open the Research Observatory to inspect all Phase 5, 6, 6.1, 9, and 9.1 experiments directly.
                </p>
              </div>
            </div>
            <Button asChild size="sm" variant="secondary" className="shrink-0">
              <Link to="/research">View Research Observatory</Link>
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
