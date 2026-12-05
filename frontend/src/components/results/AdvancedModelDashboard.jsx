import { lazy, Suspense, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { apiRequest } from '@/api/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input, NativeSelect } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { MLAssessment } from './MLAssessment';

const Curve = lazy(() => import('@/components/charts/AdvancedStudyCharts'));
const Bars = lazy(() => import('@/components/charts/ResearchStudyCharts'));
const pct = (x) => `${(x * 100).toFixed(1)}%`;
const labels = [
  ['overview', 'Overview'],
  ['models', 'Model Performance'],
  ['data', 'Dataset Analysis'],
  ['xai', 'Explainable AI'],
  ['experiments', 'Experiments'],
  ['limits', 'Limitations'],
];

function Plot({ data, xLabel, yLabel }) {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <Curve data={data} xLabel={xLabel} yLabel={yLabel} />
    </Suspense>
  );
}

function Frame({ id, title, children }) {
  return (
    <section
      id={`research-${id}`}
      className="surface-card scroll-mt-24 space-y-4 rounded-xl p-4 sm:p-6"
    >
      <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">{title}</h2>
      {children}
    </section>
  );
}

export function AdvancedModelDashboard() {
  const query = useQuery({
    queryKey: ['advanced-naming-study'],
    queryFn: async () => (await apiRequest('/api/v1/ml/study')).data,
    staleTime: 300000,
    retry: false,
  });
  const [name, setName] = useState('requests');
  const [ecosystem, setEcosystem] = useState('PyPI');
  const [assessment, setAssessment] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  if (query.isLoading) return <Skeleton className="h-48" />;
  if (!query.data?.evaluation?.selected_test) {
    return (
      <Alert title="Optimization study unavailable">
        The active model and evidence-based scans remain available.
      </Alert>
    );
  }

  const {
    evaluation: e,
    dataset_audit: dataset,
    ablation,
    calibration,
    learning_curve: learning,
    ensembles,
    promotion,
    shap_global: global,
    model_metadata: meta,
  } = query.data;
  const chosen = e.selected_test;

  const preview = async (event) => {
    event.preventDefault();
    setPending(true);
    setError('');
    setAssessment(null);
    try {
      setAssessment(
        (
          await apiRequest('/api/v1/ml/candidate/explain', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: name.trim(), ecosystem }),
          })
        ).data
      );
    } catch (failure) {
      setError(failure.message);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-5">
      <nav aria-label="Research sections" className="flex flex-wrap gap-2">
        {labels.map(([id, text]) => (
          <a
            key={id}
            href={`#research-${id}`}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors"
          >
            {text}
          </a>
        ))}
      </nav>

      <Frame id="overview" title="Phase 6.1 optimization study">
        <Alert variant="warning" title="Research candidate — active model preserved">
          {e.selected_model} improves the expanded synthetic holdout, but{' '}
          {promotion.research_eligible
            ? 'still requires regression approval before activation'
            : 'did not pass every promotion gate'}
          . Phase 6 remains the active scan model. Neither score measures real-world malware or AI-hallucination detection.
        </Alert>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            ['Candidate balanced accuracy', pct(chosen.balanced_accuracy)],
            ['Phase 6, same holdout', pct(e.phase6_same_holdout.balanced_accuracy)],
            ['Unseen transformations', pct(e.heldout_transformations.balanced_accuracy)],
            ['Final families', dataset.splits.test.families],
          ].map(([title, value]) => (
            <SpotlightCard key={title} className="p-3.5">
              <p className="text-xs text-[var(--text-secondary)]">{title}</p>
              <p className="mt-2 font-mono text-xl font-semibold tabular-nums">{value}</p>
            </SpotlightCard>
          ))}
        </div>

        <p className="text-xs text-[var(--text-secondary)]">
          Paired family-bootstrap improvement interval:{' '}
          {pct(e.paired_balanced_accuracy_improvement_CI.lower95)} to{' '}
          {pct(e.paired_balanced_accuracy_improvement_CI.upper95)}. This compares identical new test rows; the old 58.2% figure uses a different cohort.
        </p>
      </Frame>

      <Frame id="models" title="Model performance on frozen data">
        <div className="dt-table-wrap" role="region" aria-label="Optimized model comparison" tabIndex={0}>
          <table className="dt-table min-w-[680px]">
            <caption className="px-3.5 py-2.5 text-left">
              Three-fold family CV selects configurations. Individual results use threshold 0.5; the selected calibrated candidate below uses its separate validation threshold.
            </caption>
            <thead>
              <tr>
                {[
                  'Algorithm',
                  'Grouped CV',
                  'Test BA',
                  'Accuracy',
                  'F1',
                  'MCC',
                  'ROC-AUC',
                  'PR-AUC',
                ].map((r) => (
                  <th key={r}>{r}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {e.comparison.map((r) => (
                <tr key={r.algorithm}>
                  <th className="font-medium text-[var(--text-primary)]">{r.algorithm}</th>
                  <td className="font-mono">{pct(r.cv_balanced_accuracy)}</td>
                  {[
                    'balanced_accuracy',
                    'accuracy',
                    'f1',
                    'mcc',
                    'roc_auc',
                    'pr_auc_average_precision',
                  ].map((k) => (
                    <td className="font-mono" key={k}>
                      {k === 'mcc' ? r.test[k].toFixed(3) : pct(r.test[k])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
          Selected {e.selected_model}: balanced accuracy {pct(chosen.balanced_accuracy)}, F1{' '}
          {pct(chosen.f1)}, false-positive rate {pct(chosen.false_positive_rate)}, false-negative rate{' '}
          {pct(chosen.false_negative_rate)}. Threshold {e.selection.threshold.toFixed(2)}; Brier{' '}
          {chosen.brier_score.toFixed(4)}.
        </p>

        <table className="w-full max-w-md text-center text-xs sm:text-sm">
          <caption className="mb-2 text-left text-xs text-[var(--text-secondary)]">
            Candidate confusion matrix — actual rows, predicted columns
          </caption>
          <thead>
            <tr>
              <th>Actual</th>
              <th>Original</th>
              <th>Generated</th>
            </tr>
          </thead>
          <tbody>
            {chosen.confusion_matrix.map((row, i) => (
              <tr key={i}>
                <th>{i ? 'Generated' : 'Original'}</th>
                {row.map((n, j) => (
                  <td className="border border-[var(--border-subtle)] p-2.5 font-mono" key={j}>
                    {n}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        <details className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/30 p-3.5">
          <summary className="cursor-pointer text-xs sm:text-sm font-medium">
            ROC, precision-recall and calibration curves
          </summary>
          <div className="mt-4 grid min-w-0 gap-6 lg:grid-cols-2">
            <Plot
              xLabel="False-positive rate"
              yLabel="True-positive rate"
              data={chosen.roc_curve.fpr.map((x, i) => ({ x, y: chosen.roc_curve.tpr[i] }))}
            />
            <Plot
              xLabel="Recall"
              yLabel="Precision"
              data={chosen.precision_recall_curve.recall.map((x, i) => ({
                x,
                y: chosen.precision_recall_curve.precision[i],
              }))}
            />
            <Plot
              xLabel="Predicted naming probability"
              yLabel="Observed synthetic fraction"
              data={chosen.calibration_curve.map((r) => ({
                x: r.mean_probability,
                y: r.observed_fraction,
              }))}
            />
          </div>
          <p className="mt-3 text-xs text-[var(--text-secondary)]">
            Calibration: {calibration.chosen ? 'separate-family sigmoid retained' : 'raw probabilities retained'}; validation Brier{' '}
            {calibration.raw_validation.brier_score.toFixed(4)} raw versus{' '}
            {calibration.calibrated_validation.brier_score.toFixed(4)} calibrated. Calibration is specific to this generator/cohort.
          </p>
        </details>
      </Frame>

      <Frame id="data" title="Dataset analysis">
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
          Phase 6: 1,110 samples / 309 families. Phase 6.1: {dataset.rows.toLocaleString()} samples /{' '}
          {dataset.families.toLocaleString()} families. Labels distinguish original registry-listed names from independently generated variants; originals are not safety labels. Duplicate names:{' '}
          {dataset.duplicate_names}; prior-family overlap: {dataset.phase6_family_overlap}.
        </p>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(dataset.splits).map(([split, row]) => (
            <div
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/45 p-3.5 text-sm"
              key={split}
            >
              <strong className="capitalize font-display">{split}</strong>
              <p className="mt-1 font-mono text-xs">
                {row.rows} rows · {row.families} families
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                PyPI {row.ecosystems.PyPI} · npm {row.ecosystems.npm}
              </p>
            </div>
          ))}
        </div>

        <p className="text-xs text-[var(--text-secondary)]">
          Originals and variants stay in one prefix/scope family. Vectorizers and scaling fit only the training portion of each fold. Prefix and token-replacement transformations never enter fitting or calibration.
        </p>
      </Frame>

      <Frame id="xai" title="Explainable AI — individual candidate preview">
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
          This preview uses the trusted research candidate. Saved scans continue to use the active Phase 6 model. Character-pattern SHAP values add in log-odds; sigmoid converts their sum to the complete calibrated naming probability.
        </p>

        <form onSubmit={preview} className="flex flex-wrap items-end gap-3">
          <div className="w-36 space-y-1">
            <label htmlFor="candidate-eco" className="block text-xs font-medium text-[var(--text-secondary)]">
              Ecosystem
            </label>
            <NativeSelect
              id="candidate-eco"
              value={ecosystem}
              onChange={(event) => setEcosystem(event.target.value)}
            >
              <option>PyPI</option>
              <option>npm</option>
            </NativeSelect>
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <label htmlFor="candidate-name" className="block text-xs font-medium text-[var(--text-secondary)]">
              Package name
            </label>
            <Input
              id="candidate-name"
              required
              maxLength={214}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="font-mono text-xs"
            />
          </div>

          <Button type="submit" disabled={pending}>
            <Sparkles className="h-3.5 w-3.5" />
            {pending ? 'Explaining…' : 'Explain candidate'}
          </Button>
        </form>

        {error && (
          <Alert variant="error" title="Candidate preview unavailable">
            {error}
          </Alert>
        )}
        {assessment && <MLAssessment assessment={assessment} />}

        <details className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/30 p-3.5">
          <summary className="cursor-pointer text-xs sm:text-sm font-medium">
            Global character and naming contributions
          </summary>
          <div className="mt-3 space-y-2">
            <Suspense fallback={<Skeleton className="h-64" />}>
              <Bars
                horizontal
                data={global.importance.slice(0, 7).map((r) => ({
                  name: r.feature
                    .replace('characters__', 'Pattern: ')
                    .replace('lexical__', '')
                    .replaceAll('_', ' '),
                  value: r.mean_abs_shap,
                }))}
                valueLabel="Mean absolute SHAP (log-odds)"
              />
            </Suspense>
            <p className="text-xs text-[var(--text-secondary)]">
              {global.rows} held-out explanations, training-only background. Max probability-link error{' '}
              {global.max_additivity_error.toExponential(2)}. Actual beeswarm and waterfall are saved in research/phase6_1.
            </p>
          </div>
        </details>
      </Frame>

      <Frame id="experiments" title="Ablations, ensembles and learning curves">
        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <h3 className="mb-3 text-sm font-semibold">
              Feature ablation — fixed Logistic Regression
            </h3>
            <ul className="space-y-2 text-xs sm:text-sm">
              {ablation.map((r) => (
                <li
                  key={r.representation}
                  className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/45 px-3 py-2"
                >
                  <span>{r.representation}</span>
                  <span className="font-mono font-semibold">
                    grouped CV {pct(r.cv_balanced_accuracy)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold">Complementary-model ensembles</h3>
            <ul className="space-y-2 text-xs sm:text-sm">
              {ensembles.map((r) => (
                <li
                  key={r.algorithm}
                  className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/45 px-3 py-2"
                >
                  <span>{r.algorithm}</span>
                  <span className="font-mono font-semibold">
                    validation {pct(r.validation.balanced_accuracy)}{' '}
                    {r.retained ? '(retained)' : '(not retained)'}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-[var(--text-secondary)]">
              Stacking uses out-of-fold predictions from group-disjoint base fits. No in-sample base prediction trains the meta-classifier.
            </p>
          </div>
        </div>

        <details className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/30 p-3.5">
          <summary className="cursor-pointer text-xs sm:text-sm font-medium">
            Learning curve and ecosystem results
          </summary>
          <div className="mt-4 space-y-2">
            <Plot
              xLabel="Training rows"
              yLabel="Group-validation balanced accuracy"
              data={learning.map((r) => ({ x: r.rows, y: r.group_validation_BA }))}
            />
            <p className="text-xs text-[var(--text-secondary)]">
              One fixed CV fold; descriptive, not another independent test.{' '}
              {Object.entries(e.ecosystems)
                .map(([key, value]) => `${key}: ${pct(value.balanced_accuracy)}`)
                .join(' · ')}
            </p>
          </div>
        </details>
      </Frame>

      <Frame id="limits" title="Limitations and model lifecycle">
        <ul className="list-disc space-y-2 pl-5 text-xs sm:text-sm text-[var(--text-secondary)]">
          {e.limitations.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <p className="text-xs sm:text-sm text-[var(--text-primary)]">
          The candidate has improved in-distribution performance, but unseen-generator behavior fails the promotion requirement. Its calibrated probability is not a security probability. Active scan model: synthetic-naming-v1; candidate: {meta.model_version}. No automatic replacement is allowed after a failed gate.
        </p>
        <details className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/30 p-3.5">
          <summary className="cursor-pointer text-xs sm:text-sm font-medium">Promotion checks</summary>
          <ul className="mt-3 space-y-1 font-mono text-xs">
            {Object.entries(promotion.research_gates).map(([key, pass]) => (
              <li key={key}>
                {key.replaceAll('_', ' ')}: {pass ? 'passed' : 'failed'}
              </li>
            ))}
          </ul>
        </details>
      </Frame>
    </div>
  );
}
