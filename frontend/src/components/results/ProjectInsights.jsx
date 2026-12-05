import { lazy, Suspense, useState } from 'react';
import { Copy, Download, GitBranch, Layers, ShieldAlert, Sparkles } from 'lucide-react';
import { downloadSbom } from '@/api/project';
import { apiRequest } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Badge, NeutralPill } from '@/components/ui/Badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { NativeSelect } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/hooks/useToast';
import { PackageDetailDrawer } from './PackageDetailDrawer';
import { MLAssessment } from './MLAssessment';

const Graph = lazy(() => import('./DependencyGraph'));

export function ProjectInsights({ report }) {
  const [selected, setSelected] = useState(null);
  const [resultIndex, setResultIndex] = useState(0);
  const [explanation, setExplanation] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const { notify } = useToast();

  const project = report.project;
  if (!project) return null;

  const graph = project.graph;
  const coverage = project.coverage;
  const intelligence = project.intelligence;

  const explain = async () => {
    setPending(true);
    setError('');
    try {
      const response = await apiRequest(
        `/api/v1/scans/${report.scan_id}/packages/${resultIndex}/explain`,
        { method: 'POST' }
      );
      setExplanation(response.data.assessment);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setPending(false);
    }
  };

  const exported = async () => {
    setError('');
    try {
      await downloadSbom(report.scan_id);
      notify('CycloneDX SBOM downloaded', { tone: 'success' });
    } catch (failure) {
      setError(failure.message);
    }
  };

  return (
    <Card>
      <CardHeader className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              Project dependency intelligence
            </CardTitle>
            <CardDescription className="mt-1">
              {coverage.files_analyzed} files · {coverage.components} components ·{' '}
              {coverage.verified_unique_identities} unique identities verified.{' '}
              {coverage.partial
                ? 'Partial coverage — inspect limitations.'
                : 'Bounded static coverage completed.'}
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={exported}>
            <Download className="h-3.5 w-3.5" />
            Download CycloneDX SBOM
          </Button>
        </div>

        {project.repository && (
          <p className="break-all rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 px-3 py-1.5 font-mono text-[11px] text-[var(--text-secondary)]">
            {project.repository.url} · Commit {project.repository.commit}
          </p>
        )}
      </CardHeader>

      <CardContent className="min-w-0 space-y-4">
        {error && (
          <Alert variant="error" title="Project action unavailable">
            {error}
          </Alert>
        )}

        <Tabs defaultValue="graph">
          <TabsList className="w-full justify-start">
            {[
              ['graph', 'Dependency Graph'],
              ['similar', 'Similar Package Suggestions'],
              ['ml', 'ML & Explainability'],
              ['upgrades', 'Recommendations & Conflicts'],
              ['coverage', 'Scan Coverage'],
            ].map(([value, title]) => (
              <TabsTrigger key={value} value={value}>
                {title}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="graph">
            <Suspense fallback={<Skeleton className="h-96" />}>
              <Graph
                graph={graph}
                onSelect={(node) => {
                  if (Number.isInteger(node.result_index)) {
                    setSelected(report.results[node.result_index]);
                  }
                }}
              />
            </Suspense>
            {graph.cycles?.length > 0 && (
              <Alert variant="info" className="mt-4" title="Dependency cycles recorded">
                {graph.cycles.length} evidenced strongly connected groups. A cycle is not itself a security finding.
              </Alert>
            )}
          </TabsContent>

          <TabsContent value="similar">
            <div className="space-y-3">
              <p className="text-xs text-[var(--text-secondary)]">
                These candidates were rechecked in the correct public registry. Similarity does not prove maliciousness or justify automatic replacement.
              </p>
              {intelligence?.suggestions?.length ? (
                <div className="grid gap-3 md:grid-cols-2">
                  {intelligence.suggestions.map((candidate, i) => (
                    <div
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 p-4 text-xs space-y-2"
                      key={i}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="font-mono text-sm text-[var(--text-primary)]">
                          {candidate.original} → {candidate.name}
                        </strong>
                        <Badge tone="exists">{candidate.registry_state}</Badge>
                      </div>
                      <p className="text-[var(--text-secondary)] leading-relaxed">{candidate.explanation}</p>
                      <p className="font-mono text-[11px] text-[var(--text-muted)]">
                        Verified {candidate.verified_at} · edit distance {candidate.damerau_levenshtein} · Jaro-Winkler{' '}
                        {candidate.jaro_winkler.toFixed(3)}
                      </p>
                      <details className="pt-1">
                        <summary className="cursor-pointer font-medium text-[var(--accent-primary)]">
                          Reference provenance
                        </summary>
                        <p className="mt-2 text-[11px] text-[var(--text-secondary)]">{candidate.provenance}</p>
                      </details>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-[var(--border-strong)] p-6 text-center text-xs text-[var(--text-secondary)]">
                  No currently verified close candidate was found within the bounded index/check budget. This is not a complete typosquatting assessment.
                </p>
              )}
            </div>
          </TabsContent>

          <TabsContent value="ml">
            <div className="space-y-4">
              <p className="text-xs text-[var(--text-secondary)]">
                Naming predictions remain experimental. SHAP is generated only for the selected package; opening this panel does not rewrite the saved report.
              </p>
              <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                <div className="flex-1 space-y-1.5">
                  <label htmlFor="project-ml-pkg" className="block text-xs font-semibold text-[var(--text-primary)]">
                    Package for explanation
                  </label>
                  <NativeSelect
                    id="project-ml-pkg"
                    value={resultIndex}
                    onChange={(event) => {
                      setResultIndex(Number(event.target.value));
                      setExplanation(null);
                    }}
                  >
                    {report.results.map((item, i) => (
                      <option value={i} key={i}>
                        {item.dependency.ecosystem}: {item.dependency.name}{' '}
                        {item.dependency.exact_version || '(Exact version unknown)'}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <Button disabled={pending || !report.results.length} onClick={explain}>
                  <Sparkles className="h-3.5 w-3.5" />
                  {pending ? 'Explaining…' : 'Explain selected package'}
                </Button>
              </div>
              {explanation ? (
                <MLAssessment assessment={explanation} />
              ) : (
                report.results[resultIndex] && (
                  <MLAssessment assessment={report.results[resultIndex].ml} />
                )
              )}
            </div>
          </TabsContent>

          <TabsContent value="upgrades">
            <div className="space-y-5">
              <div className="space-y-3">
                <h3 className="font-display text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                  Verified upgrade boundary checks
                </h3>
                {intelligence?.upgrades?.length ? (
                  <div className="space-y-3">
                    {intelligence.upgrades.map((upgrade, i) => (
                      <div
                        key={i}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 p-4 text-xs space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <strong className="font-mono text-sm text-[var(--text-primary)]">
                            {upgrade.package}: {upgrade.from_version} → {upgrade.candidate_version}
                          </strong>
                          <Badge tone={upgrade.verified_no_matching_advisories ? 'exists' : 'vuln'}>
                            {upgrade.verified_no_matching_advisories
                              ? 'Candidate Clear at Check'
                              : 'Manual Review Required'}
                          </Badge>
                        </div>

                        <p className="text-[var(--text-primary)]">
                          {upgrade.verified_no_matching_advisories
                            ? 'Candidate exists and has no matching known advisories at this check.'
                            : 'Candidate is not verified clear of known advisories; manual review required.'}
                        </p>

                        <p className="text-[var(--text-secondary)]">
                          {upgrade.major_change
                            ? 'Major-version change; review breaking changes.'
                            : 'No major-version increment; compatibility still needs tests.'}{' '}
                          Declared constraint compatibility:{' '}
                          <span className="font-mono font-medium text-[var(--text-primary)]">
                            {upgrade.declared_constraint_compatible == null
                              ? 'unknown'
                              : upgrade.declared_constraint_compatible
                              ? 'matches'
                              : 'does not match'}
                          </span>
                          .
                        </p>

                        <p className="text-[var(--text-secondary)]">{upgrade.recommendation}</p>

                        {upgrade.dependency_path_labels?.map((path, index) => (
                          <p key={index} className="break-words font-mono text-[11px] text-[var(--text-muted)]">
                            Evidenced path: {path.join(' -> ')}
                          </p>
                        ))}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <details>
                            <summary className="cursor-pointer font-medium text-[var(--accent-primary)]">
                              Evidence and dependency paths
                            </summary>
                            <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 font-mono text-[11px]">
                              {JSON.stringify(
                                {
                                  advisories: upgrade.original_advisory_ids,
                                  remaining: upgrade.remaining_advisory_ids,
                                  paths: upgrade.dependency_paths,
                                  evidence: upgrade.evidence,
                                },
                                null,
                                2
                              )}
                            </pre>
                          </details>

                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              navigator.clipboard?.writeText(
                                `Review ${upgrade.package}@${upgrade.candidate_version}; original ${upgrade.from_version}; verified known-advisory check: ${upgrade.verified_no_matching_advisories}. Test compatibility before manually changing files.`
                              );
                              notify('Recommendation copied', { tone: 'success' });
                            }}
                          >
                            <Copy className="h-3.5 w-3.5" />
                            Copy recommendation
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-[var(--border-strong)] p-5 text-center text-xs text-[var(--text-secondary)]">
                    No candidate fixed boundary was checked for this scan. Unknown/unversioned dependencies do not receive guessed upgrades.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="font-display text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <Layers className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                  Version compatibility observations
                </h3>
                {project?.conflicts?.length ? (
                  <div className="space-y-2">
                    {project.conflicts.map((conflict, i) => (
                      <p
                        key={i}
                        className="break-words rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/50 px-3 py-2 text-xs text-[var(--text-primary)]"
                      >
                        <NeutralPill className="mr-2">{conflict.kind.replaceAll('_', ' ')}</NeutralPill>
                        {conflict.name || ''} {conflict.message}
                      </p>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-secondary)]">
                    No supported evidenced conflict found. This does not reproduce a package manager resolver.
                  </p>
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="coverage">
            <div className="space-y-4 text-xs">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/45 p-4 space-y-2">
                <p className="text-[var(--text-primary)]">{coverage.outbound_disclosure}</p>
                {coverage.monorepo_detected && (
                  <p className="text-[var(--text-secondary)]">
                    Multiple project roots detected: {coverage.manifest_project_roots}. Workspace relationships are shown only when declared and evidenced.
                  </p>
                )}
                <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                  Raw source retained: {coverage.source_retained ? 'yes' : 'no'} • Unidentified imports:{' '}
                  {coverage.unresolved_imports} • Components beyond verification cap:{' '}
                  {coverage.unverified_components}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Parser process memory ceiling applied:{' '}
                  {graph.worker_memory_limit_applied
                    ? 'yes'
                    : 'OS limit unavailable; input/time/node limits still apply'}
                  .
                </p>
              </div>

              <details className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <summary className="cursor-pointer font-semibold text-[var(--text-primary)]">
                  Files, hashes and parser limitations
                </summary>
                <ul className="mt-3 space-y-1.5 font-mono text-[11px] text-[var(--text-secondary)]">
                  {(graph?.files || []).map((file) => (
                    <li key={file.path} className="break-all">
                      {file.path} · {file.status} · {file.bytes} bytes · SHA256 {file.sha256}
                    </li>
                  ))}
                </ul>
                <ul className="mt-3 list-disc space-y-1.5 pl-4 text-xs text-[var(--text-secondary)]">
                  {(graph?.issues || []).map((issue, i) => (
                    <li key={i}>
                      {issue.file}
                      {issue.line ? `:${issue.line}` : ''}: {issue.message}
                    </li>
                  ))}
                </ul>
              </details>

              <div
                role="region"
                aria-label="Source import observations"
                tabIndex={0}
                className="dt-table-wrap max-h-96"
              >
                <table className="dt-table min-w-[650px]">
                  <caption className="px-3.5 py-2.5 text-left font-medium text-[var(--text-secondary)]">
                    Source-specific import evidence, including local/standard-library/unresolved exclusions
                  </caption>
                  <thead>
                    <tr>
                      {['File:line', 'Import evidence', 'Classification', 'Provider candidates'].map(
                        (value) => (
                          <th key={value}>{value}</th>
                        )
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {(graph?.imports || []).slice(0, 500).map((observation, i) => (
                      <tr key={i}>
                        <td className="font-mono text-[var(--text-muted)]">
                          {observation.file}:{observation.line}
                        </td>
                        <td className="font-mono text-[var(--text-primary)]">
                          {observation.statement}
                        </td>
                        <td>
                          <NeutralPill>{observation.classification}</NeutralPill>
                        </td>
                        <td className="font-mono">
                          {observation.provider_candidates?.join(', ') || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {(graph?.imports?.length || 0) > 500 && (
                <p className="text-[11px] text-[var(--text-muted)]">
                  First 500 observations displayed; all are in the authorized JSON export.
                </p>
              )}
            </div>
          </TabsContent>
        </Tabs>

        <PackageDetailDrawer
          pkgResult={selected}
          open={Boolean(selected)}
          onOpenChange={(open) => {
            if (!open) setSelected(null);
          }}
        />
      </CardContent>
    </Card>
  );
}
