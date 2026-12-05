import { lazy, Suspense } from 'react';
import { Sparkles } from 'lucide-react';
import { Skeleton } from '@/components/ui/Skeleton';
import { Badge } from '@/components/ui/Badge';

const Waterfall = lazy(() => import('@/components/charts/ShapWaterfall'));

const LABELS = {
  naming_indicator: 'Naming pattern needs review',
  uncertain: 'Naming assessment is uncertain',
  no_naming_indicator: 'No strong naming indicator',
  unavailable: 'Naming model unavailable',
  unsupported: 'Naming model not applicable',
};

function stateTone(state) {
  if (state === 'naming_indicator') return 'suspicious';
  if (state === 'no_naming_indicator') return 'exists';
  if (state === 'uncertain') return 'uncertain';
  return 'unsupported';
}

export function MLAssessment({ assessment }) {
  if (!assessment) {
    return (
      <p className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 p-3.5 text-xs text-[var(--text-secondary)]">
        This report has no stored ML assessment. Its original registry/advisory evidence is unchanged.
      </p>
    );
  }

  return (
    <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/45 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
          <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
            Experimental naming-pattern model
          </h3>
        </div>
        <Badge tone={stateTone(assessment.state)}>
          {LABELS[assessment.state] || assessment.state}
        </Badge>
      </div>

      {assessment.model_version && (
        <p className="font-mono text-[11px] text-[var(--text-muted)]">
          {assessment.model_version} · {assessment.algorithm}
        </p>
      )}

      {assessment.synthetic_variant_probability != null && (
        <p className="text-xs text-[var(--text-secondary)]">
          Generated-variant model output:{' '}
          <strong className="font-mono text-[var(--text-primary)]">
            {(assessment.synthetic_variant_probability * 100).toFixed(1)}%
          </strong>
          . This is {assessment.calibrated ? 'a separately calibrated' : 'an uncalibrated'} synthetic-class probability, not an overall security score.
        </p>
      )}

      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
        {assessment.reason ||
          'Registry facts, vulnerabilities and reported-malicious evidence remain independent and take priority. This model cannot prove a package is safe, malicious or AI-invented.'}
      </p>

      {assessment.shap && (
        <details className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
          <summary className="cursor-pointer text-xs sm:text-sm font-medium text-[var(--accent-primary)]">
            Why did the naming model produce this output?
          </summary>
          <div className="mt-4 space-y-3">
            <p className="text-xs text-[var(--text-primary)]">{assessment.shap.summary}.</p>
            <Suspense fallback={<Skeleton className="h-48" />}>
              <Waterfall explanation={assessment.shap} />
            </Suspense>
            {assessment.shap.group_contributions && (
              <details className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 p-2.5">
                <summary className="cursor-pointer text-xs font-medium text-[var(--text-primary)]">
                  Feature-group contributions
                </summary>
                <ul className="mt-2 space-y-1 font-mono text-xs text-[var(--text-secondary)]">
                  {Object.entries(assessment.shap.group_contributions).map(([group, value]) => (
                    <li key={group}>
                      {group}: {value >= 0 ? '+' : ''}
                      {value.toFixed(4)}{' '}
                      {assessment.shap.scale.includes('log-odds') ? 'log-odds' : 'probability units'}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <p className="text-[11px] text-[var(--text-secondary)]">{assessment.shap.limitations}</p>
          </div>
        </details>
      )}

      {assessment.recommended_action && (
        <p className="text-xs font-medium text-[var(--text-primary)]">
          {assessment.recommended_action}
        </p>
      )}
    </section>
  );
}
