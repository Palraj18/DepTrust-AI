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
        Loading the private SHAP explanationâ€¦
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

  return (
    <section
      aria-label="SHAP explanation"
      className="min-w-0 space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <h3 className="font-display flex items-center gap-2 text-sm sm:text-base font-semibold text-[var(--text-primary)]">
            <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            SHAP explanation for {assessment.name || 'this package'}
          </h3>
          <p className="font-mono text-[11px] text-[var(--text-secondary)]">
            {assessment.model_version} Â· {assessment.algorithm} Â· {shap.contributions.length} feature contributions.{' '}
            {assessment.cache_hit
              ? 'A cached explanation was reused when this job ran.'
              : 'This job computed a fresh explanation.'}
          </p>
        </div>
        <Badge tone={assessment.state === 'uncertain' ? 'uncertain' : 'suspicious'}>
          {assessment.state === 'uncertain' ? 'Abstained / Uncertain' : 'Experimental Naming'}
        </Badge>
      </div>

      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-3">
          <dt className="text-[11px] text-[var(--text-muted)]">Baseline score</dt>
          <dd className="mt-1 font-mono text-base font-semibold text-[var(--text-primary)]">
            {score(shap.base_value)}
          </dd>
        </div>
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-3">
          <dt className="text-[11px] text-[var(--text-muted)]">Explained model output</dt>
          <dd className="mt-1 font-mono text-base font-semibold text-[var(--text-primary)]">
            {score(shap.model_output)}
          </dd>
        </div>
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-3">
          <dt className="text-[11px] text-[var(--text-muted)]">Final model score</dt>
          <dd className="mt-1 font-mono text-base font-semibold text-[var(--text-primary)]">
            {Number.isFinite(assessment.synthetic_variant_probability)
              ? `${(assessment.synthetic_variant_probability * 100).toFixed(2)}%`
              : 'Not supplied'}
          </dd>
        </div>
      </dl>

      <div
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 p-3.5 space-y-1.5 text-xs"
        aria-label="Uncertainty and interpretation"
      >
        <p className="flex items-start gap-2 font-medium text-[var(--text-primary)]">
          <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            {assessment.state === 'uncertain'
              ? 'Uncertain â€” the model abstains from a firm naming assessment.'
              : 'This is an experimental naming assessment, not a security verdict.'}
          </span>
        </p>
        <p className="text-[var(--text-secondary)]">
          {assessment.reason ||
            'A higher score means the name resembles generated naming variants in the training data. It does not establish maliciousness or package safety.'}
        </p>
        {Number.isFinite(assessment.threshold) && (
          <p className="font-mono text-[11px] text-[var(--text-muted)]">
            Decision threshold: {(assessment.threshold * 100).toFixed(1)}%.{' '}
            {Number.isFinite(assessment.abstention_half_width) &&
              `Abstention band: Â±${(assessment.abstention_half_width * 100).toFixed(1)} percentage points.`}{' '}
            No statistical confidence interval is supplied.
          </p>
        )}
      </div>

      <p className="text-xs text-[var(--text-secondary)]">
        Positive contributions increase the explained score; negative contributions decrease it relative to the training background. Select a bar to inspect its value, or show all factors.
      </p>

      <Suspense fallback={<Skeleton className="h-48" />}>
        <Waterfall explanation={shap} />
      </Suspense>

      <p className="font-mono text-[11px] text-[var(--text-muted)]">
        Scale: {shap.scale || 'probability units'}. Additivity residual:{' '}
        {Number.isFinite(shap.additivity_error)
          ? shap.additivity_error.toExponential(2)
          : 'Not supplied'}
        . {shap.limitations}
      </p>

      {assessment.limitations?.length > 0 && (
        <details className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/30 p-3">
          <summary className="cursor-pointer text-xs font-medium text-[var(--text-primary)]">
            Model limitations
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
