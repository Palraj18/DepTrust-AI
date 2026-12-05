import { lazy, Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/api/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { PageLoader } from '@/components/ui/Skeleton';

const Waterfall = lazy(() => import('@/components/charts/ShapWaterfall'));
const percent = (value) => Number.isFinite(value) ? `${(value * 100).toFixed(1)}%` : 'Not available';
const number = (value) => Number.isFinite(value) ? value.toLocaleString() : 'Not available';

function MetricTable({ title, models }) {
  return <section aria-label={title} className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
    <table className="w-full min-w-[680px] text-left text-xs">
      <caption className="p-3 text-left font-medium">{title}</caption>
      <thead><tr>{['Model', 'Test rows', 'Grouped CV BA', 'Test BA', 'Precision', 'Recall', 'F1', 'ROC-AUC', 'False-positive rate'].map((label) => <th className="p-3" key={label}>{label}</th>)}</tr></thead>
      <tbody>{models.map((model) => <tr key={model.name} className="border-t border-[var(--border-subtle)]">
        <th className="p-3 font-medium">{model.name}</th>
        <td className="p-3">{number(model.n)}</td>
        <td className="p-3">{percent(model.cv)}</td>
        <td className="p-3">{percent(model.metrics?.balanced_accuracy)}</td>
        <td className="p-3">{percent(model.metrics?.precision)}</td>
        <td className="p-3">{percent(model.metrics?.recall)}</td>
        <td className="p-3">{percent(model.metrics?.f1)}</td>
        <td className="p-3">{percent(model.metrics?.roc_auc)}</td>
        <td className="p-3">{percent(model.metrics?.false_positive_rate)}</td>
      </tr>)}</tbody>
    </table>
  </section>;
}

export function Phase91Research() {
  const query = useQuery({
    queryKey: ['phase9-1-study'],
    queryFn: async () => (await apiRequest('/api/v1/ml/phase9-1')).data,
    staleTime: 300000,
    retry: false,
  });

  if (query.isPending) return <p role="status">Loading Phase 9.1 research preview...</p>;
  if (query.isError) return <Alert variant="warning" title="Phase 9.1 research unavailable">
    <p>{query.error.message}</p>
    <Button onClick={() => query.refetch()} disabled={query.isFetching}>Reload Phase 9.1 research</Button>
  </Alert>;
  if (!query.data?.available) return <Alert variant="warning" title="Phase 9.1 research preview unavailable">
    <p>Required research artifacts are missing, malformed, oversized, or inconsistent. No preview values are shown.</p>
    <Button onClick={() => query.refetch()} disabled={query.isFetching}>Reload Phase 9.1 research</Button>
  </Alert>;

  const data = query.data;
  const pypiModels = [
    { name: 'Frozen Phase 9 naming LR baseline', n: data.pypi.baseline.n, metrics: data.pypi.baseline },
    ...data.pypi.candidates.map((model) => ({
      name: model.model,
      n: model.metrics.n,
      cv: model.grouped_cv_balanced_accuracy,
      metrics: model.metrics,
    })),
  ];
  const npmModels = [
    { name: 'Frozen Phase 9 naming LR baseline', n: data.npm.baseline.n, metrics: data.npm.baseline },
    { name: 'Separate npm naming LR', n: data.npm.separate_model.n, metrics: data.npm.separate_model },
  ];
  const topImportance = [...data.shap.importance]
    .sort((a, b) => b.mean_abs - a.mean_abs)
    .slice(0, 10);
  const localExplanation = {
    ...data.shap.local,
    contributions: data.shap.local.contributions,
  };

  return <Card id="phase9-1-research">
    <CardHeader>
      <CardTitle>Phase 9.1: ecosystem-specific research previews</CardTitle>
    </CardHeader>
    <CardContent className="space-y-5 text-sm text-[var(--text-secondary)]">
      <Alert title="Research only — the active scan model is unchanged">
        <p>Active scan-time model: <strong>{data.active_model.model_version || 'unavailable'}</strong>
          {data.active_model.algorithm ? ` (${data.active_model.algorithm})` : ''}. Phase 9.1 candidates are not activated, are not used in scans, and do not estimate overall maliciousness or package safety.</p>
        <p className="mt-2">The target is source-labelled reported-malicious membership versus presumed benign—not AI hallucination, verified safety, or a malware verdict.</p>
      </Alert>

      <section aria-label="Phase 9.1 dataset provenance" className="space-y-2">
        <h3 className="font-semibold text-[var(--text-primary)]">Dataset provenance and evaluation cohorts</h3>
        <p><a className="underline" href={data.dataset.source_url} target="_blank" rel="noreferrer">{data.dataset.source}</a>
          {' '}at pinned revision <code>{data.dataset.revision}</code>. {data.dataset.license}</p>
        <p>{number(data.dataset.training_rows)} prepared training rows in {number(data.dataset.training_groups)} groups.
          {' '}PyPI holdout: {number(data.dataset.pypi_holdout.eligible_rows)} eligible of {number(data.dataset.pypi_holdout.raw_rows)} raw rows;
          {' '}{number(data.dataset.pypi_holdout.excluded_rows)} overlap rows excluded. npm holdout: {number(data.dataset.npm_holdout.eligible_rows)} eligible of {number(data.dataset.npm_holdout.raw_rows)} raw rows.</p>
        <details><summary className="cursor-pointer font-medium text-[var(--text-primary)]">Acquired file checksums and licensing</summary>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-xs">{data.dataset.acquired_files.map((file) => (
            <li key={file.sha256}><code>{file.path.split(/[\\/]/).pop()}</code> — {number(file.bytes)} bytes; SHA-256 <code>{file.sha256}</code>. {file.license}</li>
          ))}</ul>
        </details>
      </section>

      <MetricTable title="PyPI: same 201-row eligible holdout" models={pypiModels} />
      <p>Selection used grouped training CV before holdout scoring; threshold 0.5 was fixed, and the candidates were not calibrated. Extra Trees is the selected research preview, not an active scan model.</p>
      <MetricTable title="npm: same 452-row eligible holdout" models={npmModels} />
      <p>The separate npm model's false-positive rate is high. Its result is negative deployment evidence, not a reason to adjust the threshold after seeing the holdout.</p>

      <section aria-label="Phase 9.1 SHAP explanation" className="space-y-3">
        <h3 className="font-semibold text-[var(--text-primary)]">Genuine SHAP for the selected PyPI Extra Trees preview</h3>
        <p>{data.shap.method}. {number(data.shap.rows)} distinct held-out groups and {number(data.shap.features)} features;
          {' '}maximum additivity residual {data.shap.max_additivity_residual.toExponential(2)} and repeat contribution delta {data.shap.repeat_contribution_delta}.</p>
        <Suspense fallback={<p role="status">Loading SHAP chart...</p>}>
          <Waterfall explanation={localExplanation} outputLabel="source-labelled reported-malicious membership model output" />
        </Suspense>
        <details><summary className="cursor-pointer font-medium text-[var(--text-primary)]">Global importance in the explained sample</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs">{topImportance.map((row) => (
            <li key={row.feature}>{row.feature}: {row.mean_abs.toFixed(5)} mean absolute contribution</li>
          ))}</ol>
        </details>
      </section>

      <ul aria-label="Phase 9.1 limitations" className="list-disc space-y-1 pl-5 text-xs">
        {data.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}
        <li>SHAP describes this model's behavior on its source cohort; it is not causal evidence or proof of malicious intent.</li>
      </ul>
    </CardContent>
  </Card>;
}
