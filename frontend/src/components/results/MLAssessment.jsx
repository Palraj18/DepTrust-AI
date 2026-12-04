import { lazy, Suspense } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';

const Waterfall = lazy(() => import('@/components/charts/ShapWaterfall'));
const LABELS = { naming_indicator: 'Naming pattern needs review', uncertain: 'Naming assessment is uncertain', no_naming_indicator: 'No strong naming indicator', unavailable: 'Naming model unavailable', unsupported: 'Naming model not applicable' };
export function MLAssessment({ assessment }) {
  if (!assessment) return <p className="text-xs text-[var(--text-secondary)]">This report has no stored ML assessment. Its original registry/advisory evidence is unchanged.</p>;
  return <section className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 p-4">
    <h3 className="text-sm font-semibold">Experimental naming-pattern model</h3><p className="text-sm">{LABELS[assessment.state] || assessment.state}</p>
    {assessment.model_version && <p className="text-xs text-[var(--text-secondary)]">{assessment.model_version} · {assessment.algorithm}</p>}
    {assessment.synthetic_variant_probability != null && <p className="text-xs text-[var(--text-secondary)]">Generated-variant model output: <strong>{(assessment.synthetic_variant_probability * 100).toFixed(1)}%</strong>. This is {assessment.calibrated ? 'a separately calibrated' : 'an uncalibrated'} synthetic-class probability, not an overall security score.</p>}
    <p className="text-xs text-[var(--text-secondary)]">{assessment.reason || 'Registry facts, vulnerabilities and reported-malicious evidence remain independent and take priority. This model cannot prove a package is safe, malicious or AI-invented.'}</p>
    {assessment.shap && <details><summary className="cursor-pointer text-sm font-medium">Why did the naming model produce this output?</summary><div className="mt-4 space-y-3"><p className="text-xs">{assessment.shap.summary}.</p><Suspense fallback={<Skeleton className="h-48" />}><Waterfall explanation={assessment.shap} /></Suspense>{assessment.shap.group_contributions && <details><summary className="cursor-pointer text-xs">Feature-group contributions</summary><ul className="mt-2 space-y-1 text-xs">{Object.entries(assessment.shap.group_contributions).map(([group, value]) => <li key={group}>{group}: {value >= 0 ? '+' : ''}{value.toFixed(4)} {assessment.shap.scale.includes('log-odds') ? 'log-odds' : 'probability units'}</li>)}</ul></details>}<p className="text-xs text-[var(--text-secondary)]">{assessment.shap.limitations}</p></div></details>}
    {assessment.recommended_action && <p className="text-xs text-[var(--text-secondary)]">{assessment.recommended_action}</p>}
  </section>;
}
