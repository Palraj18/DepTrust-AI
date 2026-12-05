import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  Eye,
  FileCheck2,
  FileJson,
  FileSpreadsheet,
  Printer,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, NeutralPill } from '@/components/ui/Badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { ConceptTooltip, InfoTooltip } from '@/components/ui/Tooltip';
import {
  IncompleteAssessmentBanner,
  ScanOutcomeBreakdown,
} from '@/components/results/VersionGuidance';
import { Alert, EmptyState } from '@/components/ui/Alert';
import { NativeSelect } from '@/components/ui/Input';
import { useScanSession } from '@/hooks/useScanSession';
import { fetchReportCsv, fetchReportJson } from '@/api/scans';
import {
  deriveAggregateMetrics,
  deriveScanBreakdown,
  getPlainSummaryForPackage,
  getPrimaryObservationCategory,
  STRATEGY_META,
} from '@/utils/classification';
import { formatDurationMs, formatUtcTimestamp, parseCsvRows } from '@/utils/formatters';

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

export function ReportsPage() {
  const { scans, activeReport, setActiveScanId } = useScanSession();
  const [previewTab, setPreviewTab] = useState('visual');
  const [backendJson, setBackendJson] = useState(null);
  const [backendCsv, setBackendCsv] = useState(null);
  const [loadingFormat, setLoadingFormat] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  if (!activeReport) {
    return (
      <EmptyState
        icon={FileJson}
        title="No Active Scan Report to Export"
        description="Run a scan to preview and download human-readable reports, canonical JSON, or formula-safe CSV reports from the FastAPI backend."
        action={
          <Button asChild>
            <Link to="/scanner">
              <ScanSearch className="h-4 w-4" />
              Run a Dependency Scan
            </Link>
          </Button>
        }
      />
    );
  }

  const handleLoadAndDownload = async (format, shouldDownload) => {
    setErrorMsg(null);
    setLoadingFormat(format);
    try {
      if (format === 'json') {
        const { rawText } = await fetchReportJson(activeReport.scan_id);
        setBackendJson(rawText);
        if (shouldDownload) {
          triggerTextDownload(`deptrust-${activeReport.scan_id}.json`, rawText, 'application/json');
        }
      } else {
        const { rawText } = await fetchReportCsv(activeReport.scan_id);
        setBackendCsv(rawText);
        if (shouldDownload) {
          triggerTextDownload(`deptrust-${activeReport.scan_id}.csv`, rawText, 'text/csv;charset=utf-8');
        }
      }
      setPreviewTab(format);
    } catch (err) {
      setErrorMsg(err?.message || `Failed to fetch ${format.toUpperCase()} report from backend.`);
    } finally {
      setLoadingFormat(null);
    }
  };

  const jsonPreviewText = backendJson || JSON.stringify(activeReport, null, 2);
  const parsedCsv = backendCsv ? parseCsvRows(backendCsv) : null;
  const metrics = deriveAggregateMetrics([activeReport]);
  const breakdown = deriveScanBreakdown(activeReport);
  const summary = activeReport.summary || {};
  const results = activeReport.results || [];
  const strategyLabel = STRATEGY_META[activeReport.strategy]?.shortLabel || activeReport.strategy;
  const vulnCount = summary.vulnerable_dependencies ?? 0;
  const maliciousCount = summary.reported_malicious_dependencies ?? 0;
  const notFoundCount = summary.registry?.not_found_public ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight">
            Reports & Exports
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Human-readable executive report, canonical JSON, and formula-escaped CSV exports served by{' '}
            <code className="font-mono">/api/v1/scans/{'{scan_id}'}/report.*</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {scans.length > 1 && (
            <div className="w-full sm:w-80">
              <NativeSelect
                aria-label="Select session scan report"
                value={activeReport.scan_id}
                onChange={(e) => {
                  setActiveScanId(e.target.value);
                  setBackendJson(null);
                  setBackendCsv(null);
                  setErrorMsg(null);
                }}
              >
                {scans.map((s) => (
                  <option key={s.scan_id} value={s.scan_id}>
                    {s.source_type} • {s.scan_id.slice(0, 8)}… ({formatUtcTimestamp(s.scanned_at)})
                  </option>
                ))}
              </NativeSelect>
            </div>
          )}
          <Button asChild variant="outline" size="sm">
            <Link to={`/results/${activeReport.scan_id}`}>
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Scan Results
            </Link>
          </Button>
        </div>
      </div>

      <Card beam>
        <CardHeader>
          <CardTitle>Export Scan {activeReport.scan_id}</CardTitle>
          <CardDescription>
            CSV exports apply spreadsheet formula-prefix escaping (<code className="font-mono">=</code>,{' '}
            <code className="font-mono">+</code>, <code className="font-mono">-</code>,{' '}
            <code className="font-mono">@</code>, tabs) on untrusted package metadata.
            {activeReport.report_expires_at &&
              ` Backend retention expires ${formatUtcTimestamp(activeReport.report_expires_at)}.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <InfoTooltip label="Canonical full-fidelity JSON report preserving all registry, OSV, and SHAP evidence timestamps.">
            <Button onClick={() => handleLoadAndDownload('json', true)} disabled={loadingFormat !== null}>
              <Download className="h-4 w-4" />
              {loadingFormat === 'json' ? 'Downloading JSON...' : 'Download report.json'}
            </Button>
          </InfoTooltip>
          <InfoTooltip label="Spreadsheet-safe CSV findings export with automatic formula-prefix sanitization.">
            <Button variant="secondary" onClick={() => handleLoadAndDownload('csv', true)} disabled={loadingFormat !== null}>
              <Download className="h-4 w-4" />
              {loadingFormat === 'csv' ? 'Downloading CSV...' : 'Download report.csv'}
            </Button>
          </InfoTooltip>
          <Button variant="outline" onClick={() => handleLoadAndDownload('csv', false)} disabled={loadingFormat !== null}>
            <Eye className="h-4 w-4" />
            Preview CSV from Backend
          </Button>
          <InfoTooltip label="Opens your browser print dialog with sidebar/navigation chrome hidden via @media print.">
            <Button
              variant="ghost"
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4" />
              Print View
            </Button>
          </InfoTooltip>
        </CardContent>
      </Card>

      {errorMsg && (
        <Alert variant="error" title="Backend Export Error">
          {errorMsg}
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Report Preview</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs value={previewTab} onValueChange={setPreviewTab}>
            <TabsList>
              <TabsTrigger value="visual">
                <FileCheck2 className="h-4 w-4" />
                Visual Security Report
              </TabsTrigger>
              <TabsTrigger value="json">
                <FileJson className="h-4 w-4" />
                Canonical JSON
              </TabsTrigger>
              <TabsTrigger value="csv">
                <FileSpreadsheet className="h-4 w-4" />
                CSV Findings Table
              </TabsTrigger>
            </TabsList>

            <TabsContent value="visual">
              <div className="space-y-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 p-5 sm:p-8">
                {/* Report Masthead */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
                  <div className="space-y-1.5">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-[var(--accent-primary)]">
                      DepTrust AI Verification Report
                    </span>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
                      {activeReport.scan_name || `Dependency Assessment #${activeReport.scan_id.slice(0, 8)}`}
                    </h2>
                    <p className="font-mono text-xs text-[var(--text-muted)]">
                      ID: {activeReport.scan_id}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {maliciousCount > 0 || vulnCount > 0 ? (
                      <Badge tone="vuln">
                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                        Action Recommended
                      </Badge>
                    ) : (
                      <Badge tone="exists">
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Static Checks Complete
                      </Badge>
                    )}
                    <NeutralPill>{strategyLabel}</NeutralPill>
                    <NeutralPill>{activeReport.source_type}</NeutralPill>
                  </div>
                </div>

                {/* Metadata & Scope Grid */}
                <dl className="grid gap-3 sm:grid-cols-4 text-xs">
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
                    <dt className="text-[11px] text-[var(--text-muted)]">Verified At (UTC)</dt>
                    <dd className="mt-1 font-mono font-medium text-[var(--text-primary)]">
                      {formatUtcTimestamp(activeReport.scanned_at)}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
                    <dt className="text-[11px] text-[var(--text-muted)]">Processing Time</dt>
                    <dd className="mt-1 font-mono font-medium text-[var(--text-primary)]">
                      {formatDurationMs(activeReport.processing_duration_ms)}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
                    <dt className="text-[11px] text-[var(--text-muted)]">Packages Scanned</dt>
                    <dd className="mt-1 font-mono text-lg font-bold text-[var(--text-primary)]">
                      {summary.total_dependencies ?? results.length}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
                    <dt className="text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1">
                      <span>Confirmed Issues / Not Found</span>
                      <ConceptTooltip concept="confirmed_security_issues" />
                    </dt>
                    <dd className="mt-1 font-mono text-lg font-bold text-[var(--text-primary)]">
                      {vulnCount} confirmed / {notFoundCount} absent
                    </dd>
                  </div>
                </dl>

                <IncompleteAssessmentBanner breakdown={breakdown} />

                <ScanOutcomeBreakdown breakdown={breakdown} />

                {/* Findings Matrix Table */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                      Verified Dependency Findings ({results.length})
                    </h3>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {breakdown.unknownExactVersions > 0
                        ? `${breakdown.unknownExactVersions} exact version unknown • `
                        : ''}
                      {metrics.needsReviewPackages} needing review • Static evidence only
                    </span>
                  </div>
                  <div role="region" aria-label="Visual report findings matrix" tabIndex={0} className="dt-table-wrap">
                    <table className="dt-table min-w-[640px]">
                      <thead>
                        <tr>
                          <th>Package</th>
                          <th>Ecosystem</th>
                          <th>
                            <span className="inline-flex items-center gap-1">
                              <span>Pin / Specifier</span>
                              <ConceptTooltip concept="exact_version_unknown" />
                            </span>
                          </th>
                          <th>Finding Summary</th>
                          <th>
                            <span className="inline-flex items-center gap-1">
                              <span>Confirmed Issues</span>
                              <ConceptTooltip concept="confirmed_security_issues" />
                            </span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {results.map((item, idx) => {
                          const dep = item.dependency || {};
                          const cat = getPrimaryObservationCategory(item);
                          const summaryInfo = getPlainSummaryForPackage(item);
                          const advCount = item.vulnerabilities?.advisories?.length || 0;
                          return (
                            <tr key={`${dep.ecosystem}-${dep.name}-${idx}`}>
                              <th className="font-mono font-semibold text-[var(--text-primary)]">
                                {dep.name}
                              </th>
                              <td className="font-mono text-xs">{dep.ecosystem}</td>
                              <td className="font-mono text-xs text-[var(--text-secondary)]">
                                {dep.exact_version || dep.requested || 'No exact version specified'}
                              </td>
                              <td>
                                <div className="flex flex-wrap items-center gap-2">
                                  <Badge tone={cat.tone}>{cat.label}</Badge>
                                  <span className="text-xs text-[var(--text-secondary)]">
                                    {summaryInfo.headline}
                                  </span>
                                </div>
                              </td>
                              <td className="font-mono text-xs">
                                {advCount > 0 ? `${advCount} confirmed` : '0 confirmed'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="json">
              <pre className="max-h-[480px] overflow-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-obsidian)]/90 p-4 font-mono text-xs text-[var(--text-primary)]">
                {jsonPreviewText}
              </pre>
            </TabsContent>

            <TabsContent value="csv">
              {!parsedCsv ? (
                <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-8 text-center space-y-3">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Fetch the backend-generated CSV export to preview formula-escaped rows.
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleLoadAndDownload('csv', false)}
                    disabled={loadingFormat !== null}
                  >
                    Load CSV Preview
                  </Button>
                </div>
              ) : (
                <div role="region" aria-label="CSV findings preview" tabIndex={0} className="dt-table-wrap max-h-[480px]">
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
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
