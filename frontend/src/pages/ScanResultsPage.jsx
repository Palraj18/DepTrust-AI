import { ProjectInsights } from '@/components/results/ProjectInsights';
import { ArtifactJobs } from '@/components/jobs/ArtifactJobs';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import {
  Download,
  ExternalLink,
  FileJson,
  FileSpreadsheet,
  Lightbulb,
  PackageCheck,
  Printer,
  RefreshCw,
  ScanSearch,
  ShieldAlert,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { Alert, EmptyState } from '@/components/ui/Alert';
import { Badge, NeutralPill } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { ConceptTooltip } from '@/components/ui/Tooltip';
import { ScanSummaryBento } from '@/components/results/ScanSummaryBento';
import { FindingsTable } from '@/components/results/FindingsTable';
import {
  IncompleteAssessmentBanner,
  ScanOutcomeBreakdown,
  VersionExamplesCallout,
} from '@/components/results/VersionGuidance';
import { useScanSession } from '@/hooks/useScanSession';
import { useFetchReportMutation } from '@/hooks/useScanMutations';
import { fetchReportCsv, fetchReportJson } from '@/api/scans';
import { retrySaveScan } from '@/api/account';
import { deriveAggregateMetrics, deriveScanBreakdown, STRATEGY_META } from '@/utils/classification';
import {
  formatDurationMs,
  formatSourceLinkLabel,
  formatUtcTimestamp,
  isSafeHttpUrl,
  parseCsvRows,
  shortDigest,
} from '@/utils/formatters';
import { isValidUuid } from '@/utils/validation';

const LazyRiskDistributionChart = lazy(() =>
  import('@/components/charts/RiskDistributionChart').then((m) => ({ default: m.RiskDistributionChart }))
);
const LazyEcosystemDistributionChart = lazy(() =>
  import('@/components/charts/EcosystemDistributionChart').then((m) => ({
    default: m.EcosystemDistributionChart,
  }))
);

function triggerTextDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ScanResultsPage({ initialTab = 'packages' }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { scanId } = useParams();
  const { activeReport, getScanById, setActiveScanId, addScanReport } = useScanSession();
  const fetchMutation = useFetchReportMutation();
  const fetchAttemptedRef = useRef(null);

  const [activeTab, setActiveTab] = useState(initialTab);
  const [issueSearch, setIssueSearch] = useState('');
  const [downloadingFormat, setDownloadingFormat] = useState(null);
  const [exportError, setExportError] = useState(null);
  const [backendCsv, setBackendCsv] = useState(null);
  const [backendJson, setBackendJson] = useState(null);
  const [saving, setSaving] = useState(false);

  const report = scanId ? getScanById(scanId) : activeReport;

  useEffect(() => {
    if (scanId && getScanById(scanId)) {
      setActiveScanId(scanId);
      return;
    }
    if (scanId && isValidUuid(scanId) && fetchAttemptedRef.current !== scanId && !fetchMutation.isPending) {
      fetchAttemptedRef.current = scanId;
      fetchMutation.mutate(scanId);
    }
  }, [scanId, getScanById, setActiveScanId, fetchMutation]);

  const advisoriesList = useMemo(() => {
    if (!report?.results) return [];
    const list = [];
    for (const item of report.results) {
      for (const adv of item.vulnerabilities?.advisories || []) {
        list.push({
          ecosystem: item.dependency.ecosystem,
          packageName: item.dependency.name,
          assessedVersion: item.vulnerabilities.assessed_version,
          advisory: adv,
        });
      }
    }
    return list;
  }, [report]);

  const filteredAdvisories = useMemo(() => {
    const q = issueSearch.trim().toLowerCase();
    if (!q) return advisoriesList;
    return advisoriesList.filter(
      (m) =>
        m.packageName.toLowerCase().includes(q) ||
        m.advisory.advisory_id.toLowerCase().includes(q) ||
        (m.advisory.aliases || []).some((a) => a.toLowerCase().includes(q)) ||
        (m.advisory.summary || '').toLowerCase().includes(q)
    );
  }, [advisoriesList, issueSearch]);

  const handleExport = async (format, shouldDownload) => {
    if (!report) return;
    setExportError(null);
    setDownloadingFormat(format);
    try {
      if (format === 'json') {
        const { rawText } = await fetchReportJson(report.scan_id);
        setBackendJson(rawText);
        if (shouldDownload) {
          triggerTextDownload(`deptrust-${report.scan_id}.json`, rawText, 'application/json');
        }
      } else {
        const { rawText } = await fetchReportCsv(report.scan_id);
        setBackendCsv(rawText);
        if (shouldDownload) {
          triggerTextDownload(`deptrust-${report.scan_id}.csv`, rawText, 'text/csv;charset=utf-8');
        }
      }
    } catch (err) {
      setExportError(err?.message || `Failed to export ${format.toUpperCase()} report.`);
    } finally {
      setDownloadingFormat(null);
    }
  };

  if (fetchMutation.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (scanId && !report && fetchMutation.isError) {
    return (
      <div className="space-y-4">
        <Alert variant="error" title="Report Unavailable">
          {fetchMutation.error?.message || 'This saved report could not be opened.'}
        </Alert>
        <EmptyState
          icon={ScanSearch}
          title="Scan Report Not Found"
          description="This report may have been deleted or may belong to another account. Run a new scan to inspect fresh results."
          action={
            <Button asChild>
              <Link to="/scanner">Run New Scan</Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (!report) {
    return (
      <EmptyState
        icon={ScanSearch}
        title="No Scan Results Yet"
        description="Run a scan first to see which packages were found, which have confirmed security issues, and what actions to take next."
        action={
          <Button asChild>
            <Link to="/scanner">Start a New Scan</Link>
          </Button>
        }
      />
    );
  }

  const singleMetrics = deriveAggregateMetrics([report]);
  const breakdown = deriveScanBreakdown(report);
  const parsedCsv = backendCsv ? parseCsvRows(backendCsv) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight">Scan Results</h1>
          {report.scan_name && <p className="mt-1 break-words font-semibold text-[var(--text-primary)]">{report.scan_name}</p>}
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Clear, evidence-backed summary for your scan. Click <strong>View Details</strong> on any package for full explanations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/vulnerabilities">
              <ShieldAlert className="h-3.5 w-3.5" />
              OSV Analysis
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/explainability">
              <Lightbulb className="h-3.5 w-3.5" />
              Rule & ML Audit
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/reports">
              <FileJson className="h-3.5 w-3.5" />
              Export View
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/scanner">
              <RefreshCw className="h-3.5 w-3.5" />
              Scan Another Project
            </Link>
          </Button>
        </div>
      </div>

      {exportError && (
        <Alert variant="error" title="Export Failed">
          {exportError}
        </Alert>
      )}

      <p className="text-xs text-[var(--text-secondary)]">
        Assessment uses registry evidence{report.strategy !== 'registry_only' ? ', exact-version advisories' : ''}{report.strategy === 'hybrid' ? ' and explainable rules' : ''}.{' '}
        {report.results.some((r) => r.ml?.available)
          ? 'Stored experimental naming-model assessments are available in package details.'
          : 'This snapshot has no available stored naming-model assessment.'}{' '}
        <Link to="/research" className="font-medium text-[var(--accent-primary)] underline">
          Validation status and research results
        </Link>
      </p>

      {report.retrieved_from_history && (
        <Alert title="Saved report · original evidence">
          This is a historical snapshot from {formatUtcTimestamp(report.scanned_at)}. Opening it does not recheck the packages. Start a new scan for fresh verification.
        </Alert>
      )}

      {report.persistence?.status === 'failed' && (
        <Alert
          variant="warning"
          title="Scan completed, but not saved"
          action={
            <Button
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                setExportError(null);
                try {
                  const saved = await retrySaveScan(report.scan_id);
                  addScanReport(saved);
                  if (saved.persistence?.status === 'saved') {
                    queryClient.invalidateQueries({ queryKey: ['history', user?.id] });
                    queryClient.invalidateQueries({ queryKey: ['dashboard', user?.id] });
                  }
                } catch (err) {
                  setExportError(err.message);
                } finally {
                  setSaving(false);
                }
              }}
            >
              {saving ? 'Saving…' : 'Retry saving'}
            </Button>
          }
        >
          Your results are available now, but saving could not be confirmed. Download a copy or retry saving before the recovery window ends.
        </Alert>
      )}

      <ScanSummaryBento
        report={report}
        onDownloadJson={() => handleExport('json', true)}
        onDownloadCsv={() => handleExport('csv', true)}
        downloadingFormat={downloadingFormat}
      />

      <ArtifactJobs key={report.scan_id} report={report} />
      {report.project && <ProjectInsights report={report} />}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="w-full justify-start">
          <TabsTrigger value="packages">
            <PackageCheck className="h-4 w-4" />
            Package Results ({report.results?.length || 0})
          </TabsTrigger>
          <TabsTrigger value="issues">
            <ShieldAlert className="h-4 w-4" />
            Confirmed Security Issues ({advisoriesList.length})
          </TabsTrigger>
          <TabsTrigger value="charts">
            <Lightbulb className="h-4 w-4" />
            Breakdowns & Scope
          </TabsTrigger>
          <TabsTrigger value="export">
            <FileSpreadsheet className="h-4 w-4" />
            Export & Technical Metadata
          </TabsTrigger>
        </TabsList>

        <TabsContent value="packages">
          <Card>
            <CardHeader>
              <CardTitle>Package Results</CardTitle>
              <CardDescription>
                Each row explains what was found and what to do next. Open <strong>View Details</strong> for evidence and fixed versions.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FindingsTable results={report.results || []} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="issues">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5">
                  <CardTitle>Confirmed Security Issues ({advisoriesList.length})</CardTitle>
                  <ConceptTooltip concept="confirmed_security_issues" />
                </div>
                <CardDescription>
                  Exact-version advisories matched in OSV for this scan.
                </CardDescription>
              </div>
              {advisoriesList.length > 0 && (
                <Input
                  value={issueSearch}
                  onChange={(e) => setIssueSearch(e.target.value)}
                  placeholder="Filter by package, CVE, or GHSA..."
                  aria-label="Filter security issues"
                  className="max-w-xs"
                />
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {filteredAdvisories.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
                  {advisoriesList.length === 0
                    ? 'No matching security advisories were returned for the exact package versions checked.'
                    : 'No security issues match your search.'}
                </p>
              ) : (
                filteredAdvisories.map(({ ecosystem, packageName, assessedVersion, advisory }, idx) => (
                  <div
                    key={`${packageName}-${advisory.advisory_id}-${idx}`}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 p-4 space-y-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {advisory.reported_malicious ? (
                          <Badge tone="malicious">Reported Malicious</Badge>
                        ) : (
                          <Badge tone="vuln">Known Vulnerability</Badge>
                        )}
                        <span className="font-mono text-sm font-bold text-[var(--text-primary)]">
                          {advisory.advisory_id}
                        </span>
                        <NeutralPill className="font-mono">
                          {ecosystem}: {packageName}@{assessedVersion}
                        </NeutralPill>
                      </div>
                      {advisory.aliases?.length > 0 && (
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          {advisory.aliases.join(', ')}
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                      {advisory.summary}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div>
                        <span className="text-[var(--text-muted)]">Fixed Versions (from advisory): </span>
                        <span className="font-mono font-semibold text-[var(--text-primary)]">
                          {advisory.fixed_versions?.length
                            ? advisory.fixed_versions.join(', ')
                            : 'Not supplied by source'}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {(advisory.references || []).filter(isSafeHttpUrl).slice(0, 3).map((refUrl) => (
                          <a
                            key={refUrl}
                            href={refUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-[var(--accent-primary)] hover:underline"
                          >
                            {formatSourceLinkLabel(refUrl)}
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        ))}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="charts">
          <div className="space-y-5">
            <IncompleteAssessmentBanner breakdown={breakdown} />

            <Card>
              <CardHeader>
                <CardTitle>Verification Distinction Breakdown</CardTitle>
                <CardDescription>
                  Confirmed security issues, unknown exact versions, clean advisory checks, verification failures, missing names, and experimental ML outputs are tracked separately.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <ScanOutcomeBreakdown breakdown={breakdown} />
                {breakdown.unknownExactVersions > 0 && <VersionExamplesCallout />}
              </CardContent>
            </Card>

            <div className="grid gap-5 lg:grid-cols-12">
              <Card className="lg:col-span-7">
                <CardHeader>
                  <CardTitle>Package Status Breakdown</CardTitle>
                </CardHeader>
                <CardContent>
                  <Suspense fallback={<Skeleton className="h-52" />}>
                    <LazyRiskDistributionChart data={singleMetrics.categoryDistribution} />
                  </Suspense>
                </CardContent>
              </Card>
              <Card className="lg:col-span-5">
                <CardHeader>
                  <CardTitle>Package Sources</CardTitle>
                </CardHeader>
                <CardContent>
                  <Suspense fallback={<Skeleton className="h-52" />}>
                    <LazyEcosystemDistributionChart ecosystemCounts={singleMetrics.ecosystemCounts} />
                  </Suspense>
                </CardContent>
              </Card>
            </div>

            {report.limitations?.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Scan Scope & Limitations</CardTitle>
                </CardHeader>
                <CardContent className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                  {report.limitations.map((lim, idx) => (
                    <p key={idx}>• {lim}</p>
                  ))}
                  <p>• {report.origin_limitations}</p>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="export">
          <Card>
            <CardHeader>
              <CardTitle>Export Report & Technical Metadata</CardTitle>
              <CardDescription>
                Download a copy of the original saved evidence for your records.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-3">
                  <p className="text-[var(--text-muted)]">Scan ID</p>
                  <p className="font-mono font-semibold break-all">{report.scan_id}</p>
                </div>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-3">
                  <p className="text-[var(--text-muted)]">Input SHA-256</p>
                  <p className="font-mono font-semibold" title={report.source_sha256}>
                    {shortDigest(report.source_sha256, 16)}
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-3">
                  <p className="text-[var(--text-muted)]">Scan Mode & Duration</p>
                  <p className="font-mono font-semibold">
                    {STRATEGY_META[report.strategy]?.shortLabel || report.strategy} •{' '}
                    {formatDurationMs(report.processing_duration_ms)}
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-3">
                  <p className="text-[var(--text-muted)]">Temporary Cache Expires</p>
                  <p className="font-mono font-semibold">
                    {report.report_expires_at
                      ? formatUtcTimestamp(report.report_expires_at)
                      : report.persistence?.status === 'saved'
                      ? 'Saved to your account'
                      : 'Temporary recovery only'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button onClick={() => handleExport('json', true)} disabled={downloadingFormat !== null}>
                  <Download className="h-4 w-4" />
                  Download JSON Report
                </Button>
                <Button variant="secondary" onClick={() => handleExport('csv', true)} disabled={downloadingFormat !== null}>
                  <Download className="h-4 w-4" />
                  Download CSV Report
                </Button>
                <Button variant="outline" onClick={() => handleExport('csv', false)} disabled={downloadingFormat !== null}>
                  <FileSpreadsheet className="h-4 w-4" />
                  Preview CSV Table
                </Button>
                <Button variant="ghost" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" />
                  Print
                </Button>
              </div>

              {parsedCsv ? (
                <div role="region" aria-label="CSV findings preview" tabIndex={0} className="dt-table-wrap max-h-96">
                  <table className="dt-table">
                    <thead className="sticky top-0">
                      <tr>
                        {parsedCsv.headers.map((h, i) => (
                          <th key={i} className="font-mono">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {parsedCsv.rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="font-mono text-[11px] max-w-xs truncate" title={cell}>
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <details>
                  <summary className="cursor-pointer text-xs font-medium text-[var(--accent-primary)] hover:underline inline-flex items-center gap-1.5">
                    <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
                    Preview Canonical JSON Payload
                  </summary>
                  <pre className="mt-2 max-h-96 overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-4 font-mono text-xs">
                    {backendJson || JSON.stringify(report, null, 2)}
                  </pre>
                </details>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
