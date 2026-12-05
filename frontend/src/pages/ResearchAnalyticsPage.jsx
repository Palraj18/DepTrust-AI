import { lazy, Suspense, useState } from 'react';
import { FlaskConical, Layers, ShieldAlert, Sparkles } from 'lucide-react';
import { AdvancedModelDashboard } from '@/components/results/AdvancedModelDashboard';
import { ModelDashboard } from '@/components/results/ModelDashboard';
import { Phase9Research } from '@/components/results/Phase9Research';
import { Phase91Research } from '@/components/results/Phase91Research';
import { useQuery } from '@tanstack/react-query';
import { fetchResearchSummary } from '@/api/research';
import { Alert, EmptyState } from '@/components/ui/Alert';
import { Badge, NeutralPill } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { PageLoader, Skeleton } from '@/components/ui/Skeleton';
import { InfoTooltip } from '@/components/ui/Tooltip';
import { formatUtcTimestamp } from '@/utils/formatters';
import { cn } from '@/utils/cn';

const StudyChart = lazy(() => import('@/components/charts/ResearchStudyCharts'));
const NAMES = {
  registry_only: 'Registry only',
  registry_osv: 'Registry + advisories',
  hybrid: 'Evidence + rules',
};
const percent = (v) => (v == null ? 'Not applicable' : `${(v * 100).toFixed(1)}%`);
const ms = (v) => (v == null ? 'Unavailable' : `${v.toFixed(1)} ms`);

const OBSERVATORY_VIEWS = [
  { id: 'all', label: 'All Studies' },
  { id: 'phase91', label: 'Phase 9.1 Previews' },
  { id: 'phase9', label: 'Phase 9 Cohort' },
  { id: 'phase61', label: 'Phase 6.1 Optimization' },
  { id: 'phase6', label: 'Active Phase 6 RF' },
  { id: 'phase5', label: 'Phase 5 Audits & Latency' },
];

function Plot({ data, label }) {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <StudyChart data={data} valueLabel={label} />
    </Suspense>
  );
}

function Panel({ title, children }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs sm:text-sm text-[var(--text-secondary)]">
        {children}
      </CardContent>
    </Card>
  );
}

export function ResearchAnalyticsPage() {
  const [view, setView] = useState('all');
  const query = useQuery({
    queryKey: ['research-summary'],
    queryFn: fetchResearchSummary,
    staleTime: 300000,
  });

  if (query.isLoading) return <PageLoader label="Loading recorded research results" />;
  if (query.isError) {
    return (
      <Alert
        variant="error"
        title="Research results unavailable"
        action={<Button onClick={() => query.refetch()}>Retry</Button>}
      >
        {query.error.message}
      </Alert>
    );
  }
  if (query.data?.availability !== 'available') {
    return (
      <EmptyState
        title="Research not yet available"
        description="Run the reproducible research scripts to generate audited results. No placeholder metrics are shown."
      />
    );
  }

  const {
    dataset: audit,
    registry_study: registry,
    advisory_study: study,
    controls,
    supplementary: extra,
    scaling_latency: scaling,
  } = query.data;

  const show = (id) => view === 'all' || view === id;

  return (
    <div className="space-y-7">
      {/* Observatory Header */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="uncertain">
            <FlaskConical className="h-3 w-3" aria-hidden="true" />
            Research Observatory
          </Badge>
          <NeutralPill className="font-mono text-[11px]">
            Active scan model: synthetic-naming-v1 (RF)
          </NeutralPill>
          <NeutralPill className="font-mono text-[11px]">
            Previews: Non-active
          </NeutralPill>
        </div>

        <div>
          <h1 className="font-editorial text-2xl sm:text-4xl font-extrabold tracking-tight">
            Research & evidence
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-[var(--text-secondary)]">
            Recorded pilot experiments, their scope, and what remains unproven. These results are
            separate from your private scan statistics and use distinct evaluation cohorts.
          </p>
        </div>

        {/* Scientific Observatory Model-Separation Banner */}
        <div className="grid gap-3 md:grid-cols-3 text-xs">
          <SpotlightCard liquid beam className="p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--text-primary)]">Active Scan Inference</span>
              <Badge tone="exists">Active</Badge>
            </div>
            <p className="font-mono text-xs text-[var(--accent-primary)]">
              synthetic-naming-v1 (Random Forest)
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Naming-pattern heuristic with genuine TreeExplainer SHAP; registry/OSV evidence always takes priority.
            </p>
          </SpotlightCard>

          <SpotlightCard className="p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--text-primary)]">Phase 9 & 9.1 Previews</span>
              <Badge tone="uncertain">Research Only</Badge>
            </div>
            <p className="font-mono text-xs text-[var(--text-primary)]">
              Calibrated LR & Static PyPI Extra Trees
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Evaluated on reported-malicious vs. presumed-benign source cohorts; blocked from scan-time activation.
            </p>
          </SpotlightCard>

          <SpotlightCard className="p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--text-primary)]">Metric Discipline</span>
              <InfoTooltip label="Balanced accuracy avoids inflating scores on imbalanced datasets where ordinary accuracy can mislead.">
                <span className="cursor-help underline decoration-dotted text-[11px] text-[var(--accent-primary)]">
                  Why Balanced Accuracy?
                </span>
              </InfoTooltip>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
              Balanced accuracy, precision, recall, F1, ROC-AUC, and false-positive rates are kept strictly scoped to their own holdouts.
            </p>
          </SpotlightCard>
        </div>

        {/* Interactive Research Evolution Timeline Filter */}
        <div
          role="group"
          aria-label="Filter research observatory sections"
          className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/70 p-1.5 backdrop-blur-md"
        >
          {OBSERVATORY_VIEWS.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setView(item.id)}
                className={cn(
                  'rounded-xl px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer',
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--text-primary)] shadow-xs border border-[var(--accent-primary)]/40'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {show('phase9') && <Phase9Research />}
      {show('phase91') && <Phase91Research />}
      {show('phase61') && <AdvancedModelDashboard />}

      {show('phase6') && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold">
              Preserved Phase 6 benchmark and earlier evidence
            </h2>
          </div>
          <ModelDashboard />
          <Alert title="Historical hallucination classifier remains unavailable">
            The historical corpora still do not support the planned independent split. Phase 6 uses a separately scoped synthetic naming experiment above. Heuristic scores and synthetic-class probabilities are not overall security probabilities.
          </Alert>
        </section>
      )}

      {show('phase5') && (
        <div className="space-y-7">
          <section aria-labelledby="dataset-title" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                <h2 id="dataset-title" className="font-display text-lg font-semibold">
                  Dataset audit
                </h2>
              </div>
              <p className="font-mono text-xs text-[var(--text-secondary)]">
                Trend Micro Slopsquatting Â· MIT Â· revision {audit.source_revision.slice(0, 12)} Â· audited{' '}
                {formatUtcTimestamp(audit.audited_at)}
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                ['Source records', audit.source_records],
                ['Package mentions', audit.module_occurrences],
                ['Distinct name candidates', audit.unique_canonical_candidates],
                ['Empty package lists', audit.empty_module_records],
              ].map(([label, value]) => (
                <SpotlightCard key={label} className="p-4">
                  <dt className="text-xs text-[var(--text-secondary)]">{label}</dt>
                  <dd className="mt-2 font-mono text-2xl font-semibold tabular-nums">
                    {value.toLocaleString()}
                  </dd>
                </SpotlightCard>
              ))}
            </dl>

            <div className="grid gap-5 lg:grid-cols-2">
              <Panel title="Historical name labels">
                <Plot
                  label="Distinct candidate names"
                  data={[
                    {
                      name: 'Reported missing',
                      value: audit.class_distribution_unique.source_reported_missing,
                    },
                    {
                      name: 'Not flagged missing',
                      value: audit.class_distribution_unique.source_not_reported_missing,
                    },
                  ]}
                />
                <p>
                  Historical source labels are not maliciousness or safety labels. No explicit ecosystem labels were supplied; these are Python-context candidates.
                </p>
              </Panel>

              <Panel title="Why training was withheld">
                <p>
                  {audit.connected_groups} connected package/prompt group contains{' '}
                  {audit.component_sizes[0]} names. Reusing packages or prompt families across splits would leak information.
                </p>
                <ul className="list-disc space-y-2 pl-5">
                  {audit.supervised_gate.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
                <details className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 p-3">
                  <summary className="cursor-pointer font-medium text-[var(--text-primary)]">
                    Supplementary dataset review
                  </summary>
                  {extra ? (
                    <div className="mt-3 space-y-2 text-xs">
                      <p>
                        Names Can Hurt: {extra.rows.toLocaleString()} rows,{' '}
                        {extra.labelled_rows.toLocaleString()} labeled rows, {extra.unique_names} names.
                        Largest joint group: {extra.component_sizes[0]};{' '}
                        {extra.overlap_with_trendmicro_names} overlap Trend Micro.
                      </p>
                      <p>{extra.decision}</p>
                      <p>
                        Registry response and metadata-presence features reveal its target. The 9.9 GB dataset was not downloaded.
                      </p>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs">Review not recorded.</p>
                  )}
                </details>
              </Panel>
            </div>
          </section>

          <section aria-labelledby="registry-title" className="space-y-4">
            <h2 id="registry-title" className="font-display text-lg font-semibold">
              Historical claims versus current observations
            </h2>
            {registry ? (
              <>
                <p className="text-sm text-[var(--text-secondary)]">
                  {registry.eligible} PyPI candidates checked; {registry.excluded_for_reference_review}{' '}
                  ambiguous references excluded. Observed {formatUtcTimestamp(registry.verified_at)}.
                  Current registration does not establish when a name was registered or whether a historical label was correct.
                </p>
                <div className="grid gap-5 lg:grid-cols-2">
                  <Panel title="Current registry observations">
                    <Plot
                      label="Candidate names"
                      data={[
                        { name: 'Found', value: registry.current_counts.exists || 0 },
                        { name: 'Absent', value: registry.current_counts.not_found_public || 0 },
                        { name: 'Uncertain', value: registry.current_counts.unknown || 0 },
                      ]}
                    />
                  </Panel>

                  <div
                    role="region"
                    aria-label="Historical and current registry table"
                    tabIndex={0}
                    className="dt-table-wrap min-w-0"
                  >
                    <table className="dt-table min-w-[420px] [overflow-wrap:normal]">
                      <caption className="px-4 py-3 text-left font-medium text-[var(--text-primary)]">
                        Source label / current observation
                      </caption>
                      <thead>
                        <tr>
                          {['Historical label', 'Found', 'Absent', 'Uncertain'].map((v) => (
                            <th key={v}>{v}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {Object.entries(registry.historical_current_table).map(([label, counts]) => (
                          <tr key={label}>
                            <th className="font-normal text-[var(--text-primary)]">
                              {label === 'historically_missing'
                                ? 'Reported missing'
                                : 'Not flagged missing'}
                            </th>
                            <td className="font-mono">{counts.exists || 0}</td>
                            <td className="font-mono">{counts.not_found_public || 0}</td>
                            <td className="font-mono">{counts.unknown || 0}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="border-t border-[var(--border-subtle)] p-4 text-xs text-[var(--text-secondary)]">
                      Uncertain observations preserve service, response-size and budget limitations. This is descriptive concordance, not detector accuracy.
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-sm text-[var(--text-secondary)]">Registry study not recorded.</p>
            )}
          </section>

          <section aria-labelledby="strategy-title" className="space-y-4">
            <h2 id="strategy-title" className="font-display text-lg font-semibold">
              Verification strategy comparison
            </h2>
            {study ? (
              <>
                <Alert title="Read the scores in context">
                  {study.cases} correlated boundary cases from four source advisories and three package names test specific advisory membership. A correct negative means that advisory does not affect that version. It does not establish safety or general detection accuracy.
                </Alert>
                <div
                  role="region"
                  aria-label="Strategy comparison table"
                  tabIndex={0}
                  className="dt-table-wrap"
                >
                  <table className="dt-table min-w-[760px] [overflow-wrap:normal]">
                    <caption className="px-4 py-3 text-left text-[var(--text-secondary)]">
                      Identical cases; unavailable capabilities stay inapplicable.
                    </caption>
                    <thead>
                      <tr>
                        {[
                          'Strategy',
                          'Precision',
                          'Recall',
                          'F1',
                          'Coverage',
                          'Abstention',
                          'Cold p50',
                          'Warm p50',
                        ].map((v) => (
                          <th key={v}>{v}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {study.systems.map((s) => (
                        <tr key={s.strategy}>
                          <th className="font-medium text-[var(--text-primary)]">
                            {NAMES[s.strategy]}
                          </th>
                          {['precision', 'recall', 'f1', 'coverage', 'abstention_rate'].map(
                            (key) => (
                              <td className="font-mono" key={key}>
                                {s.applicable ? percent(s.metrics[key]) : 'Not applicable'}
                              </td>
                            )
                          )}
                          <td className="font-mono">{ms(s.latency.cold.p50_ms)}</td>
                          <td className="font-mono">{ms(s.latency.warm.p50_ms)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="grid gap-5 lg:grid-cols-2">
                  <Panel title="Application-cold scan latency">
                    <Plot
                      label="Milliseconds (median)"
                      data={study.systems.map((s) => ({
                        name: NAMES[s.strategy],
                        value: s.latency.cold.p50_ms,
                      }))}
                    />
                    <p>
                      Three paired cold/warm repetitions per strategy on {study.unique_dependency_versions}{' '}
                      dependency versions. Cold clears the application cache, not DNS, TLS, operating-system or CDN caches. All p95 and raw timings are recorded in the experiment output.
                    </p>
                  </Panel>

                  <Panel title="Advisory decisions with uncertainty">
                    {study.systems
                      .filter((s) => s.applicable)
                      .map((s) => (
                        <div key={s.strategy}>
                          <h3 className="mb-2 font-medium text-[var(--text-primary)]">
                            {NAMES[s.strategy]}
                          </h3>
                          <table className="w-full text-center text-xs">
                            <caption className="sr-only">
                              True class rows; decision columns
                            </caption>
                            <thead>
                              <tr>
                                <th>True class</th>
                                <th>Negative</th>
                                <th>Positive</th>
                                <th>Unknown</th>
                              </tr>
                            </thead>
                            <tbody>
                              {s.metrics.confusion_matrix.map((row, i) => (
                                <tr key={i}>
                                  <th className="p-2 font-normal">
                                    {i ? 'Affected' : 'Not affected'}
                                  </th>
                                  {row.map((value, j) => (
                                    <td
                                      key={j}
                                      className="border border-[var(--border-subtle)] p-2 font-mono"
                                    >
                                      {value}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ))}
                    <p>
                      Registry-only has no advisory detector. Its lack of decisions is a capability boundary, not zero accuracy. ROC-AUC and PR-AUC are unavailable without a suitable continuous predictor.
                    </p>
                  </Panel>
                </div>
              </>
            ) : (
              <p className="text-sm text-[var(--text-secondary)]">Advisory experiment not recorded.</p>
            )}
          </section>

          <details className="surface-card rounded-xl p-4 sm:p-5">
            <summary className="cursor-pointer font-display text-sm font-semibold text-[var(--text-primary)]">
              Additional metrics and 1 / 10 / 50-name performance study
            </summary>
            <div className="mt-4 space-y-4 text-xs text-[var(--text-secondary)]">
              {study && (
                <div
                  role="region"
                  aria-label="Additional advisory metrics"
                  tabIndex={0}
                  className="dt-table-wrap"
                >
                  <table className="dt-table min-w-[640px] [overflow-wrap:normal]">
                    <caption className="px-3 py-2 text-left">
                      Specific advisory membership; selective metrics exclude unknown decisions.
                    </caption>
                    <thead>
                      <tr>
                        {[
                          'Strategy',
                          'Accuracy',
                          'False positive rate',
                          'False negative rate',
                          'Operational recall',
                        ].map((v) => (
                          <th key={v}>{v}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {study.systems.map((s) => (
                        <tr key={s.strategy}>
                          <th className="font-normal text-[var(--text-primary)]">
                            {NAMES[s.strategy]}
                          </th>
                          {[
                            'accuracy',
                            'false_positive_rate',
                            'false_negative_rate',
                            'operational_recall',
                          ].map((key) => (
                            <td className="font-mono" key={key}>
                              {s.applicable ? percent(s.metrics[key]) : 'Not applicable'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {scaling ? (
                <>
                  <p>
                    Unversioned PyPI names isolate metadata workload; no exact-version advisory queries occur in this study. Three paired repetitions per tier/strategy. Partial scans remain in the recorded sample.
                  </p>
                  <div
                    role="region"
                    aria-label="Scaling latency table"
                    tabIndex={0}
                    className="dt-table-wrap"
                  >
                    <table className="dt-table min-w-[640px] [overflow-wrap:normal]">
                      <thead>
                        <tr>
                          {['Strategy', 'Names', 'Cache', 'p50', 'p95', 'Partial scans'].map(
                            (v) => (
                              <th key={v}>{v}</th>
                            )
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {scaling.summary.map((row) => (
                          <tr key={`${row.strategy}-${row.dependencies}-${row.cache}`}>
                            <th className="font-normal text-[var(--text-primary)]">
                              {NAMES[row.strategy]}
                            </th>
                            <td className="font-mono">{row.dependencies}</td>
                            <td>{row.cache}</td>
                            <td className="font-mono">{ms(row.p50_ms)}</td>
                            <td className="font-mono">{ms(row.p95_ms)}</td>
                            <td className="font-mono">
                              {row.partial_scans} / {row.n}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <p>Scaling study not recorded.</p>
              )}
            </div>
          </details>

          <section aria-labelledby="explain-title" className="space-y-4">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <h2 id="explain-title" className="font-display text-lg font-semibold">
                Explainability and controlled checks
              </h2>
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              <Panel title="Evidence and rule explanations">
                <p>
                  {controls
                    ? `${controls.passed} of ${controls.checks} controlled checks passed across ${controls.cases} constructed evidence states.`
                    : 'Controlled checks not recorded.'}{' '}
                  These verify behavior on deliberate fixtures, not real-world detection accuracy.
                </p>
                <p>
                  Timeouts remain uncertain; absence is not called malicious; advisory and registry findings coexist; missing metadata does not become a zero score. Heuristic-on/off comparison preserves authoritative facts.
                </p>
                <p>
                  All controlled findings have evidence, a rule ID, explanation, limitation and recommendation. Field completeness is not a human explanation-quality study.
                </p>
              </Panel>

              <Panel title="ML feature importance and predictions">
                <p>
                  Historical hallucination prediction remains unavailable. The separately trained synthetic naming model and its actual SHAP importance are shown above; those results do not validate a historical-hallucination classifier.
                </p>
                <p>
                  Descriptive features cover name length, digits, separators, tokens, entropy, vowel share and edit distance to a fixed small vocabulary. Registry status and missing metadata are excluded.
                </p>
                <p>
                  Phase 6 SHAP values explain the actual fitted naming model. Registry/advisory evidence and metadata-rule contributions retain their separate meanings.
                </p>
              </Panel>
            </div>
          </section>

          <details className="surface-card rounded-xl p-4 sm:p-5">
            <summary className="cursor-pointer font-display text-sm font-semibold text-[var(--text-primary)]">
              Provenance, reproducibility and limitations
            </summary>
            <div className="mt-4 space-y-3 text-xs sm:text-sm text-[var(--text-secondary)]">
              <p>
                Raw public corpora stay in ignored datasets. Versioned scripts, SHA-256 manifests, notices, feature definitions, raw predictions and timing artifacts are stored under research/; reports are in docs/.
              </p>
              <ul className="list-disc space-y-2 pl-5">
                {[...audit.limitations, ...(study?.limitations || [])].map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
              <p>
                The evaluated contribution concerns traceable evidence, exact-version scope, independent findings and explicit uncertainty. Combining registry checks and Random Forest is established prior work.
              </p>
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
