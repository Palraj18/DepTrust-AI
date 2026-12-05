import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Download, Eye, FileJson, FileSpreadsheet, Printer, ScanSearch } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { Alert, EmptyState } from '@/components/ui/Alert';
import { NativeSelect } from '@/components/ui/Input';
import { useScanSession } from '@/hooks/useScanSession';
import { fetchReportCsv, fetchReportJson } from '@/api/scans';
import { formatUtcTimestamp, parseCsvRows } from '@/utils/formatters';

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
  const [previewTab, setPreviewTab] = useState('json');
  const [backendJson, setBackendJson] = useState(null);
  const [backendCsv, setBackendCsv] = useState(null);
  const [loadingFormat, setLoadingFormat] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  if (!activeReport) {
    return (
      <EmptyState
        icon={FileJson}
        title="No Active Scan Report to Export"
        description="Run a scan to preview and download canonical JSON or formula-safe CSV reports from the FastAPI backend."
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Reports & Exports
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Canonical JSON and formula-escaped CSV exports served by{' '}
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

      <Card>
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
          <Button onClick={() => handleLoadAndDownload('json', true)} disabled={loadingFormat !== null}>
            <Download className="h-4 w-4" />
            {loadingFormat === 'json' ? 'Downloading JSON...' : 'Download report.json'}
          </Button>
          <Button variant="secondary" onClick={() => handleLoadAndDownload('csv', true)} disabled={loadingFormat !== null}>
            <Download className="h-4 w-4" />
            {loadingFormat === 'csv' ? 'Downloading CSV...' : 'Download report.csv'}
          </Button>
          <Button variant="outline" onClick={() => handleLoadAndDownload('csv', false)} disabled={loadingFormat !== null}>
            <Eye className="h-4 w-4" />
            Preview CSV from Backend
          </Button>
          <Button
            variant="ghost"
            onClick={() => window.print()}
            title="Use browser print dialog if a hardcopy printout is needed"
          >
            <Printer className="h-4 w-4" />
            Print View
          </Button>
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
              <TabsTrigger value="json">
                <FileJson className="h-4 w-4" />
                Canonical JSON
              </TabsTrigger>
              <TabsTrigger value="csv">
                <FileSpreadsheet className="h-4 w-4" />
                CSV Findings Table
              </TabsTrigger>
            </TabsList>

            <TabsContent value="json">
              <pre className="max-h-[480px] overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-4 font-mono text-xs text-[var(--text-primary)]">
                {jsonPreviewText}
              </pre>
            </TabsContent>

            <TabsContent value="csv">
              {!parsedCsv ? (
                <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-8 text-center space-y-3">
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
