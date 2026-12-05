import { Suspense, lazy } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/api/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';

const Waterfall = lazy(() => import('@/components/charts/ShapWaterfall'));

export function JobExplanation({ jobId, userId }) {
  const result = useQuery({
    queryKey: ['job-explanation', userId, jobId],
    queryFn: async () => (await apiRequest(`/api/v1/jobs/${jobId}/result`)).data,
    retry: false, staleTime: 0, gcTime: 0,
  });
  if (result.isPending) return <p role="status">Loading the private SHAP explanation…</p>;
  if (result.isError) return <Alert variant="error" title="Explanation could not be loaded"><p>{result.error.message}</p><Button size="sm" onClick={() => result.refetch()} disabled={result.isFetching}>Try loading again</Button></Alert>;
  const assessment = result.data?.assessment;
  const shap = assessment?.shap;
  if (!assessment?.available || !shap?.contributions?.length || !Number.isFinite(shap.base_value) || !Number.isFinite(shap.model_output)) {
    return <Alert variant="warning" title="Explanation unavailable">{assessment?.reason || 'This job returned no usable SHAP contributions. Review the JSON or resubmit the explanation.'}</Alert>;
  }
  const logOdds = shap.scale?.includes('log-odds');
  const score = (value) => logOdds ? value.toFixed(4) : `${(value * 100).toFixed(2)}%`;
  return <section aria-label="SHAP explanation" className="min-w-0 space-y-4 border-t border-[var(--border-subtle)] pt-4">
    <h3 className="font-semibold">SHAP explanation for {assessment.name || 'this package'}</h3>
    <p className="text-xs text-[var(--text-secondary)]">{assessment.model_version} · {assessment.algorithm} · {shap.contributions.length} feature contributions. {assessment.cache_hit ? 'A cached explanation was reused when this job ran.' : 'This job computed a fresh explanation.'}</p>
    <dl className="grid gap-3 text-sm sm:grid-cols-3">
      <div><dt>Baseline score</dt><dd className="font-semibold">{score(shap.base_value)}</dd></div>
      <div><dt>Explained model output</dt><dd className="font-semibold">{score(shap.model_output)}</dd></div>
      <div><dt>Final model score</dt><dd className="font-semibold">{Number.isFinite(assessment.synthetic_variant_probability) ? `${(assessment.synthetic_variant_probability * 100).toFixed(2)}%` : 'Not supplied'}</dd></div>
    </dl>
    <div className="space-y-1 text-sm" aria-label="Uncertainty and interpretation">
      <p className="font-medium">{assessment.state === 'uncertain' ? 'Uncertain — the model abstains from a firm naming assessment.' : 'This is an experimental naming assessment, not a security verdict.'}</p>
      <p>{assessment.reason || 'A higher score means the name resembles generated naming variants in the training data. It does not establish maliciousness or package safety.'}</p>
      {Number.isFinite(assessment.threshold) && <p className="text-xs">Decision threshold: {(assessment.threshold * 100).toFixed(1)}%. {Number.isFinite(assessment.abstention_half_width) && `Abstention band: ±${(assessment.abstention_half_width * 100).toFixed(1)} percentage points.`} No statistical confidence interval is supplied.</p>}
    </div>
    <p className="text-xs">Positive contributions increase the explained score; negative contributions decrease it relative to the training background. Select a bar to inspect its value, or show all factors.</p>
    <Suspense fallback={<p role="status">Loading contribution chart…</p>}><Waterfall explanation={shap} /></Suspense>
    <p className="text-xs text-[var(--text-secondary)]">Scale: {shap.scale || 'probability units'}. Additivity residual: {Number.isFinite(shap.additivity_error) ? shap.additivity_error.toExponential(2) : 'Not supplied'}. {shap.limitations}</p>
    {assessment.limitations?.length > 0 && <details><summary className="cursor-pointer text-sm">Model limitations</summary><ul className="list-disc space-y-1 pl-5 text-xs">{assessment.limitations.map((text) => <li key={text}>{text}</li>)}</ul></details>}
  </section>;
}
