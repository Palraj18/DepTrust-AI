import { lazy, Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchModelOverview } from '@/api/ml';
import { Card, CardHeader, CardContent, CardTitle } from '@/components/ui/Card';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { Alert } from '@/components/ui/Alert';
import { Skeleton } from '@/components/ui/Skeleton';

const Plot = lazy(() => import('@/components/charts/ResearchStudyCharts'));
const pct = (n) => (n == null ? 'Unavailable' : `${(n * 100).toFixed(1)}%`);

export function ModelDashboard() {
  const query = useQuery({
    queryKey: ['naming-model'],
    queryFn: fetchModelOverview,
    staleTime: 300000,
    retry: false,
  });

  if (query.isLoading) return <Skeleton className="h-40" />;
  if (query.isError || !query.data?.info?.status?.available) {
    return (
      <Alert title="Experimental naming model unavailable">
        Evidence-based scanning remains available. No synthetic prediction is substituted.
      </Alert>
    );
  }

  const { info, evaluation, importance } = query.data;
  const chosen = evaluation.comparison.find((r) => r.selected);

  return (
    <section className="space-y-4">
      <h2 className="font-display text-lg font-semibold">Trained naming-pattern model & SHAP</h2>
      <Alert variant="warning" title="Synthetic task, limited generalization">
        {info.status.algorithm} · {info.status.model_version}. This model distinguishes generator-created naming variants from unaltered registry-listed references. It is not a real-world hallucination, typosquatting-intent or malware detector. Held-out balanced accuracy: {pct(chosen.test.balanced_accuracy)}.
      </Alert>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['Prepared samples', info.dataset.rows],
          ['Independent families', info.dataset.families],
          ['Held-out samples', info.dataset.splits.test.rows],
          ['Family overlap', info.dataset.family_overlap],
        ].map(([label, value]) => (
          <SpotlightCard key={label} className="p-4">
            <p className="text-xs text-[var(--text-secondary)]">{label}</p>
            <p className="mt-2 font-mono text-xl font-semibold tabular-nums">{value}</p>
          </SpotlightCard>
        ))}
      </div>

      <div role="region" aria-label="Naming model comparison" tabIndex={0} className="dt-table-wrap">
        <table className="dt-table min-w-[780px] [overflow-wrap:normal]">
          <caption className="px-3.5 py-2.5 text-left">
            Configurations/thresholds selected on validation; held-out synthetic results below.
          </caption>
          <thead>
            <tr>
              {[
                'Algorithm',
                'Balanced accuracy',
                'Accuracy',
                'Precision',
                'Recall',
                'F1',
                'ROC-AUC',
                'PR-AUC',
              ].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {evaluation.comparison.map((r) => (
              <tr key={r.algorithm}>
                <th className="font-medium text-[var(--text-primary)]">
                  {r.algorithm}
                  {r.selected ? ' (selected)' : ''}
                </th>
                {[
                  'balanced_accuracy',
                  'accuracy',
                  'precision',
                  'recall',
                  'f1',
                  'roc_auc',
                  'pr_auc_average_precision',
                ].map((key) => (
                  <td className="font-mono" key={key}>
                    {pct(r.test[key])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Actual global SHAP importance</CardTitle>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<Skeleton className="h-64" />}>
              <Plot
                horizontal
                data={importance.importance.slice(0, 6).map((r) => ({
                  name: r.feature.replaceAll('_', ' '),
                  value: r.mean_abs_shap,
                }))}
                valueLabel="Mean absolute SHAP (probability units)"
              />
            </Suspense>
            <p className="mt-2 text-xs text-[var(--text-secondary)]">
              {importance.rows} held-out examples; training-only background. Importance explains model behavior, not malicious intent.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Selected model: synthetic holdout</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <table className="w-full text-center text-xs">
              <caption className="mb-2 text-left text-[var(--text-secondary)]">
                Rows are actual class; columns are model decision.
              </caption>
              <thead>
                <tr>
                  <th>Actual</th>
                  <th>Original</th>
                  <th>Generated</th>
                </tr>
              </thead>
              <tbody>
                {chosen.test.confusion_matrix.map((row, i) => (
                  <tr key={i}>
                    <th className="p-3 font-medium">{i ? 'Generated' : 'Original'}</th>
                    {row.map((n, j) => (
                      <td className="border border-[var(--border-subtle)] p-3 font-mono" key={j}>
                        {n}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-[var(--text-secondary)]">
              False-positive rate {pct(chosen.test.false_positive_rate)}; false-negative rate{' '}
              {pct(chosen.test.false_negative_rate)}. Brier score {chosen.test.brier_score.toFixed(4)}; this is not independent probability calibration.
            </p>
            <p className="font-mono text-[11px] text-[var(--text-muted)]">
              Model prediction: {chosen.prediction_ms_per_sample.toFixed(3)} ms/sample in the recorded batch. SHAP: {info.metadata.shap.mean_explanation_ms.toFixed(2)} ms/sample. Startup/import and HTTP latency are separate.
            </p>
          </CardContent>
        </Card>
      </div>

      <details className="surface-card rounded-xl p-4">
        <summary className="cursor-pointer text-xs sm:text-sm font-medium text-[var(--text-primary)]">
          Data, model selection and limitations
        </summary>
        <div className="mt-3 space-y-3 text-xs sm:text-sm text-[var(--text-secondary)]">
          <p>
            {evaluation.selection}. All generated variants and related prefix/scope families stay in one split. Anchor-reference families are excluded from samples. No registry status or metadata-presence feature is used.
          </p>
          <ul className="list-disc space-y-2 pl-5">
            {evaluation.limitations.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <p>
            Real local waterfall explanations are stored in hybrid scan reports. Historical snapshots retain their original model version; missing artifacts produce explicit unavailable states.
          </p>
        </div>
      </details>
    </section>
  );
}
