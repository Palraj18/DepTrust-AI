import { lazy, Suspense, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/api/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';

const Waterfall = lazy(() => import('@/components/charts/ShapWaterfall'));
const pct = (value) => Number.isFinite(value) ? `${(100 * value).toFixed(1)}%` : 'Unavailable';

export function Phase9Research() {
  const [showExplanation, setShowExplanation] = useState(false);
  const query = useQuery({ queryKey: ['phase9-study'], queryFn: async () => (await apiRequest('/api/v1/ml/phase9')).data, staleTime: 60000, retry: false });
  if (query.isPending) return <p role="status">Loading Phase 9 research...</p>;
  if (query.isError) return <Alert variant="warning" title="Phase 9 research unavailable"><p>{query.error.message}</p><Button onClick={() => query.refetch()} disabled={query.isFetching}>Reload research</Button></Alert>;
  if (!query.data?.available) return null;
  const data = query.data;
  return <Card id="phase9-research"><CardHeader><CardTitle>Phase 9: dataset research and explainable assessment</CardTitle></CardHeader><CardContent className="min-w-0 space-y-4 break-words text-sm">
    <p><strong>Research model: {data.selected_model}</strong> · {data.version}. Target: {data.target}.</p>
    <Alert title="Research model remains separate from scans">Active scan model: {data.active_application_model}. This new classifier has a different target and is not activated. Its score is not a verified probability of malware or package safety.</Alert>
    <p>{data.dataset.rows.toLocaleString()} package versions; {data.dataset.reported_malicious.toLocaleString()} reported malicious and {data.dataset.presumed_benign.toLocaleString()} presumed benign. {data.dataset.groups.toLocaleString()} conservative groups. Source: <a className="underline" href={data.dataset.source_url} target="_blank" rel="noreferrer">{data.dataset.source}</a> ({data.dataset.license}).</p>
    <p>{data.dataset.supplied_split_family_overlaps} naming families crossed the supplied splits; grouping was strengthened before fresh splits. Family/publisher/package groups do not cross the new partitions. Test: {data.dataset.splits.test.rows} rows in {data.dataset.splits.test.groups} groups.</p>
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[['Balanced accuracy', data.selected_test.balanced_accuracy], ['Precision', data.selected_test.precision], ['Recall', data.selected_test.recall], ['False-positive rate', data.selected_test.false_positive_rate]].map(([label, value]) => <div key={label}><dt className="text-xs text-[var(--text-secondary)]">{label}</dt><dd className="font-semibold">{pct(value)}</dd></div>)}</dl>
    <p className="text-sm">Per-ecosystem balanced accuracy: npm {pct(data.ecosystems.npm.balanced_accuracy)}; PyPI {pct(data.ecosystems.PyPI.balanced_accuracy)}. The pooled result conceals poor PyPI detection, so it does not justify activation.</p>
    <details><summary className="cursor-pointer font-medium">Controlled model comparison and dataset limits</summary><div role="region" aria-label="Phase 9 model comparison" tabIndex={0} className="mt-3 overflow-auto"><table className="w-full min-w-[560px] text-left text-xs"><caption className="p-2 text-left">Same fresh group-disjoint test; model selected by training-only grouped CV, not test accuracy</caption><thead><tr>{['Model', 'CV balanced accuracy', 'Test balanced accuracy', 'F1', 'ROC-AUC'].map((label) => <th className="p-2" key={label}>{label}</th>)}</tr></thead><tbody>{data.models.map((model) => <tr key={model.name}><th className="p-2 font-normal">{model.name}</th>{[model.cv_BA, model.test.balanced_accuracy, model.test.f1, model.test.roc_auc].map((value, i) => <td className="p-2" key={i}>{pct(value)}</td>)}</tr>)}</tbody></table></div><ul className="mt-3 list-disc space-y-2 pl-5 text-xs">{data.limitations.map((line) => <li key={line}>{line}</li>)}</ul></details>
    <p>Separate registry study: {data.external_registry.rows} source-asserted historical observations; {data.external_registry.historical_registered_now} names are registered now. This does not prove attacker registration or validate historical labels.</p>
    <p>Preserved naming benchmark: stable RF balanced accuracy {pct(data.naming_benchmark.RF_BA)}, candidate {pct(data.naming_benchmark.candidate_BA)} on the same reused rows. Candidate unseen-transformation result: {pct(data.naming_benchmark.unseen_transformations_BA)}. These metrics are not comparable to report-membership results above.</p>
    <Button variant="outline" className="max-w-full whitespace-normal" aria-expanded={showExplanation} aria-controls="phase9-local-shap" onClick={() => setShowExplanation((value) => !value)}>{showExplanation ? 'Hide research SHAP explanation' : 'View research SHAP explanation'}</Button>
    {showExplanation && <section id="phase9-local-shap" aria-label="Phase 9 local SHAP" className="min-w-0 space-y-3"><h3 className="font-semibold">Actual calibrated-model SHAP</h3><p className="text-xs">{data.shap.method}. {data.shap.sample_rows} sampled held-out rows; maximum additivity residual {data.shap.max_additivity_error.toExponential(2)}. Positive contributions increase dataset report-membership score; negative contributions decrease it.</p><p>Base: {pct(data.shap.local.base_value)}. Final model output: {pct(data.shap.local.model_output)}. This is one research example, not your private scan or a safety verdict.</p><Suspense fallback={<p role="status">Loading contribution chart...</p>}><Waterfall explanation={data.shap.local} outputLabel="calibrated dataset report-membership output" /></Suspense><details><summary>Global importance in the explained sample</summary><ul className="mt-2 space-y-1 text-xs">{data.shap.importance.map((row) => <li key={row.feature}>{row.feature}: {row.mean_abs.toFixed(4)} mean absolute contribution</li>)}</ul></details></section>}
  </CardContent></Card>;
}
