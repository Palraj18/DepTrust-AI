import { Suspense, lazy } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Sparkles } from 'lucide-react';
import { apiRequest } from '@/api/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';

const Waterfall = lazy(() => import('@/components/charts/ShapWaterfall'));

export function JobExplanation({ jobId, userId }) {
  const result = useQuery({
    queryKey: ['job-explanation', userId, jobId],
    queryFn: async () => (await apiRequest(`/api/v1/jobs/${jobId}/result`)).data,
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });

  if (result.isPending) {
    return (
      <p role="status" className="text-xs text-[var(--text-secondary)]">
        Loading the private SHAP explanation…
      </p>
    );
  }

  if (result.isError) {
    return (
      <Alert variant="error" title="Explanation could not be loaded">
        <p>{result.error.message}</p>
        <Button
          size="sm"
          className="mt-2"
          onClick={() => result.refetch()}
          disabled={result.isFetching}
        >
          Try loading again
        </Button>
      </Alert>
    );
  }

  const assessment = result.data?.assessment;
  const shap = assessment?.shap;

  if (
    !assessment?.available ||
    !shap?.contributions?.length ||
    !Number.isFinite(shap.base_value) ||
    !Number.isFinite(shap.model_output)
  ) {
    return (
      <Alert variant="warning" title="Explanation unavailable">
        {assessment?.reason ||
          'This job returned no usable SHAP contributions. Review the JSON or resubmit the explanation.'}
      </Alert>
    );
  }

  const logOdds = shap.scale?.includes('log-odds');
  const score = (value) => (logOdds ? value.toFixed(4) : `${(value * 100).toFixed(2)}%`);
  const netShift = shap.model_output - shap.base_value;
  const probScore = Number.isFinite(assessment.synthetic_variant_probability)
    ? assessment.synthetic_variant_probability
    : !logOdds && Number.isFinite(shap.model_output)
    ? shap.model_output
    : null;
  const thresholdPct = Number.isFinite(assessment.threshold)
    ? Math.max(0, Math.min(100, assessment.threshold * 100))
    : null;
  const bandHalfPct = Number.isFinite(assessment.abstention_half_width)
    ? assessment.abstention_half_width * 100
    : 0;
  const bandStartPct = thresholdPct != null ? Math.max(0, thresholdPct - bandHalfPct) : 0;
  const bandWidthPct = thresholdPct != null ? Math.min(100 - bandStartPct, bandHalfPct * 2) : 0;
  const markerPct = probScore != null ? Math.max(0, Math.min(100, probScore * 100)) : null;
  const basePctOnGauge = !logOdds && Number.isFinite(shap.base_value) ? Math.max(0, Math.min(100, shap.base_value * 100)) : null;

  return (
    <section
      aria-label="SHAP explanation"
      className="surface-hardware ambient-studio-glow min-w-0 space-y-5 rounded-2xl p-4 sm:p-6"
    >
      {/* 1. Model Summary Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display flex items-center gap-2 text-base sm:text-lg font-bold text-[var(--text-primary)]">
              <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              SHAP explanation for {assessment.name || 'this package'}
            </h3>
            {assessment.ecosystem && (
              <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                {assessment.ecosystem}
              </span>
            )}
          </div>
          <p className="font-mono text-[11px] text-[var(--text-secondary)]">
            {assessment.model_version} · {assessment.algorithm} · {shap.contributions.length} feature contributions ·{' '}
            {assessment.cache_hit ? 'Cached artifact reused' : 'Freshly computed explanation'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {assessment.out_of_range && <Badge tone="absent">Out-of-training-range inputs</Badge>}
          <Badge tone={assessment.state === 'uncertain' ? 'uncertain' : 'suspicious'}>
            {assessment.state === 'uncertain' ? 'Abstained / Uncertain' : 'Experimental Naming'}
          </Badge>
        </div>
      </div>

      {/* Single non-duplicated metric ribbon */}
      <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/55 p-3">
          <dt className="text-[11px] text-[var(--text-muted)]">Baseline score</dt>
          <dd className="mt-1 font-mono text-base font-semibold text-[var(--text-primary)] tabular-nums">
            {score(shap.base_value)}
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/55 p-3">
          <dt className="text-[11px] text-[var(--text-muted)]">Net feature shift</dt>
          <dd className="mt-1 font-mono text-base font-semibold text-[var(--accent-primary)] tabular-nums">
            {netShift >= 0 ? '+' : ''}
            {logOdds ? netShift.toFixed(4) : `${(netShift * 100).toFixed(2)} pts`}
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/55 p-3">
          <dt className="text-[11px] text-[var(--text-muted)]">Explained output</dt>
          <dd className="mt-1 font-mono text-base font-semibold text-[var(--text-primary)] tabular-nums">
            {score(shap.model_output)}
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/55 p-3">
          <dt className="text-[11px] text-[var(--text-muted)]">Final model score</dt>
          <dd className="mt-1 font-mono text-base font-semibold text-[var(--text-primary)] tabular-nums">
            {Number.isFinite(assessment.synthetic_variant_probability)
              ? `${(assessment.synthetic_variant_probability * 100).toFixed(2)}%`
              : 'Not supplied'}
          </dd>
        </div>
      </dl>

      {/* 2. Interactive Visual Decision Boundary Indicator */}
      <div
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 p-4 space-y-3 text-xs"
        aria-label="Uncertainty and interpretation"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="flex items-start gap-2 font-medium text-[var(--text-primary)]">
            <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {assessment.state === 'uncertain'
                ? 'Uncertain — the model abstains from a firm naming assessment.'
                : 'This is an experimental naming assessment, not a security verdict or malware probability.'}
            </span>
          </p>
          {thresholdPct != null && (
            <span className="font-mono text-[11px] text-[var(--text-muted)]">
              Threshold {thresholdPct.toFixed(1)}%
              {bandHalfPct > 0 ? ` · Abstention ±${bandHalfPct.toFixed(1)} pts` : ''}
            </span>
          )}
        </div>

        {thresholdPct != null && markerPct != null && (
          <div className="space-y-2 pt-1">
            <div className="relative h-5 w-full rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
              {bandWidthPct > 0 && (
                <div
                  className="absolute inset-y-0 bg-violet-500/25 border-x border-violet-400/50"
                  style={{ left: `${bandStartPct}%`, width: `${bandWidthPct}%` }}
                  title={`Abstention zone: ${(bandStartPct).toFixed(1)}% – ${(bandStartPct + bandWidthPct).toFixed(1)}%`}
                />
              )}
              {basePctOnGauge != null && (
                <div
                  className="absolute inset-y-0.5 w-px border-l border-dashed border-sky-400/80"
                  style={{ left: `${basePctOnGauge}%` }}
                  title={`Training baseline: ${basePctOnGauge.toFixed(1)}%`}
                />
              )}
              <div
                className="absolute inset-y-0 w-0.5 bg-[var(--text-muted)]"
                style={{ left: `${thresholdPct}%` }}
                title={`Decision threshold: ${thresholdPct.toFixed(1)}%`}
              />
              <div
                className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3.5 w-3.5 rounded-full border-2 border-[var(--bg-canvas)] shadow-md transition-[left] duration-500 ease-out ${
                  assessment.state === 'uncertain'
                    ? 'bg-violet-400'
                    : markerPct >= thresholdPct
                    ? 'bg-amber-400'
                    : 'bg-teal-400'
                }`}
                style={{ left: `${markerPct}%` }}
                title={`Model score: ${markerPct.toFixed(2)}%`}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[var(--text-muted)]">
              <span>0% (Registry Anchor-like)</span>
              <span className="flex flex-wrap items-center gap-3">
                {basePctOnGauge != null && (
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-px border-l border-dashed border-sky-400" aria-hidden="true" />
                    Base {basePctOnGauge.toFixed(0)}%
                  </span>
                )}
                <span>Abstention band centered at {thresholdPct.toFixed(0)}%</span>
              </span>
              <span>100% (Variant-like)</span>
            </div>
          </div>
        )}

        <p className="text-[var(--text-secondary)] leading-relaxed">
          {assessment.reason ||
            'A higher score means the name resembles generated naming variants in the training data. It does not establish maliciousness or package safety.'}
        </p>
      </div>

      {/* 3. Mathematical SHAP Waterfall & Feature Inspector */}
      <Suspense fallback={<Skeleton className="h-56" />}>
        <Waterfall explanation={shap} hideSummary />
      </Suspense>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-muted)] border-t border-[var(--border-subtle)] pt-3">
        <span>
          Scale: {shap.scale || 'probability units'} · Additivity residual:{' '}
          {Number.isFinite(shap.additivity_error) ? shap.additivity_error.toExponential(2) : 'Not supplied'}
        </span>
        {shap.limitations && <span className="font-sans">{shap.limitations}</span>}
      </div>

      {assessment.limitations?.length > 0 && (
        <details className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/30 p-3">
          <summary className="cursor-pointer text-xs font-medium text-[var(--text-primary)]">
            Model limitations & scope caveats ({assessment.limitations.length})
          </summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[var(--text-secondary)]">
            {assessment.limitations.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
