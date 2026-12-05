import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Download, ExternalLink, Search, Trash2 } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ScanComparison } from '@/components/results/ScanComparison';
import { downloadSbom } from '@/api/project';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, NativeSelect } from '@/components/ui/Input';
import { Alert, EmptyState } from '@/components/ui/Alert';
import { Badge, NeutralPill } from '@/components/ui/Badge';
import { DrawerContent } from '@/components/ui/Dialog';
import { PageLoader } from '@/components/ui/Skeleton';
import { useToast } from '@/hooks/useToast';
import { useHistory } from '@/hooks/useAccountQueries';
import { useAuth } from '@/hooks/useAuth';
import { useScanSession } from '@/hooks/useScanSession';
import { deleteScan } from '@/api/account';
import { STRATEGY_META } from '@/utils/classification';
import { formatUtcTimestamp } from '@/utils/formatters';

export function HistoryPage() {
  const { user } = useAuth();
  const { removeScanReport } = useScanSession();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [compareIds, setCompareIds] = useState([]);
  const [exportError, setExportError] = useState('');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ limit: 20, offset: 0, q: '', source: '', category: '' });
  const [deleting, setDeleting] = useState(null);
  const [deleted, setDeleted] = useState(false);

  const history = useHistory(filters);
  const mutation = useMutation({
    mutationFn: deleteScan,
    onSuccess: (_, id) => {
      removeScanReport(id);
      setDeleting(null);
      setDeleted(true);
      queryClient.invalidateQueries({ queryKey: ['history', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', user?.id] });
    },
  });

  const items = history.data?.items || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight">Scan History</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Your saved scans, available when you return. Evidence retains its original verification time.
          </p>
        </div>
        <Button asChild size="sm">
          <Link to="/scanner">New scan</Link>
        </Button>
      </div>

      <Card>
        <CardContent className="pt-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setFilters((f) => ({ ...f, q: search.trim(), offset: 0 }));
            }}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div>
              <label htmlFor="history-search" className="sr-only">
                Search package names
              </label>
              <Input
                id="history-search"
                placeholder="Search package names"
                maxLength={128}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="history-source" className="sr-only">
                Scan source
              </label>
              <NativeSelect
                id="history-source"
                value={filters.source}
                onChange={(e) => setFilters((f) => ({ ...f, source: e.target.value, offset: 0 }))}
              >
                <option value="">All scan sources</option>
                <option value="manual">Manual entry</option>
                <option value="package.json">package.json</option>
                <option value="requirements.txt">requirements.txt</option>
                {Object.entries({
                  source_code: 'Source code',
                  files: 'Project files',
                  project_zip: 'Project ZIP',
                  github: 'GitHub',
                  manifest: 'Manifest',
                  lockfile: 'Lockfile',
                }).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div>
              <label htmlFor="history-category" className="sr-only">
                Filter findings
              </label>
              <NativeSelect
                id="history-category"
                value={filters.category}
                onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value, offset: 0 }))}
              >
                <option value="">All findings</option>
                <option value="vulnerable">Confirmed security issues</option>
                <option value="malicious">Reported malicious</option>
                <option value="missing">Missing packages</option>
                <option value="partial">Incomplete checks</option>
              </NativeSelect>
            </div>

            <Button type="submit" variant="outline">
              <Search className="h-4 w-4" />
              Search
            </Button>
          </form>
        </CardContent>
      </Card>

      <ScanComparison key={compareIds.join(':')} ids={compareIds} clear={() => setCompareIds([])} />

      {exportError && (
        <Alert variant="error" title="SBOM export unavailable">
          {exportError}
        </Alert>
      )}
      {deleted && (
        <Alert variant="success" title="Scan deleted">
          The report has been removed from your account.
        </Alert>
      )}
      {history.isError && (
        <Alert
          variant="error"
          title="History unavailable"
          action={<Button onClick={() => history.refetch()}>Retry</Button>}
        >
          {history.error.message}
        </Alert>
      )}

      {history.isLoading && user ? (
        <PageLoader />
      ) : !history.isError && !items.length ? (
        <EmptyState
          icon={Clock}
          title="No saved scans found"
          description="Run a new scan or adjust your search. Only scans saved to your account appear here."
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{history.data?.total ?? 0} saved scans</CardTitle>
            <CardDescription>
              Select up to two reports to compare changes in dependencies and advisory evidence.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {/* Structured Desktop Report Library Table */}
            <div className="hidden md:block dt-table-wrap border-0 rounded-t-none">
              <table className="dt-table">
                <thead>
                  <tr>
                    <th className="w-10">Cmp</th>
                    <th>Scan / Snapshot</th>
                    <th>Source & Strategy</th>
                    <th>Findings Summary</th>
                    <th>Verified (UTC)</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((scan) => (
                    <tr key={scan.scan_id}>
                      <td>
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent-primary)] cursor-pointer"
                          aria-label={`Compare scan ${scan.scan_id.slice(0, 8)}`}
                          checked={compareIds.includes(scan.scan_id)}
                          disabled={!compareIds.includes(scan.scan_id) && compareIds.length >= 2}
                          onChange={(event) =>
                            setCompareIds((ids) =>
                              event.target.checked
                                ? [...ids, scan.scan_id]
                                : ids.filter((id) => id !== scan.scan_id)
                            )
                          }
                        />
                      </td>
                      <td className="min-w-[180px]">
                        <div className="space-y-0.5">
                          <Link
                            to={`/results/${scan.scan_id}`}
                            className="font-display font-semibold text-sm text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors block truncate max-w-[240px]"
                          >
                            {scan.scan_name || `Scan #${scan.scan_id.slice(0, 8)}`}
                          </Link>
                          <span className="font-mono text-[11px] text-[var(--text-muted)]">
                            #{scan.scan_id.slice(0, 8)} · {scan.summary?.total_dependencies ?? 0} packages
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1.5">
                          <NeutralPill>{scan.source_type}</NeutralPill>
                          <NeutralPill>{STRATEGY_META[scan.strategy]?.shortLabel || scan.strategy}</NeutralPill>
                        </div>
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1.5">
                          {(scan.summary?.vulnerable_dependencies ?? 0) > 0 && (
                            <Badge tone="vuln">{scan.summary.vulnerable_dependencies} confirmed issue{scan.summary.vulnerable_dependencies === 1 ? '' : 's'}</Badge>
                          )}
                          {(scan.summary?.versions?.unresolved ?? 0) > 0 && (
                            <Badge tone="uncertain">
                              {scan.summary.versions.unresolved} version unknown
                            </Badge>
                          )}
                          {(scan.summary?.registry?.not_found_public ?? 0) > 0 && (
                            <Badge tone="absent">{scan.summary.registry.not_found_public} not found</Badge>
                          )}
                          {scan.partial_failure && <Badge tone="suspicious">Partial checks</Badge>}
                          {(scan.summary?.vulnerable_dependencies ?? 0) === 0 &&
                            (scan.summary?.versions?.unresolved ?? 0) === 0 &&
                            (scan.summary?.registry?.not_found_public ?? 0) === 0 &&
                            !scan.partial_failure && (
                              <Badge tone="exists">No Matched Advisories</Badge>
                            )}
                        </div>
                      </td>
                      <td className="font-mono text-[11px] text-[var(--text-secondary)] whitespace-nowrap">
                        {formatUtcTimestamp(scan.scanned_at)}
                      </td>
                      <td className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={async () => {
                              setExportError('');
                              try {
                                await downloadSbom(scan.scan_id);
                                notify('CycloneDX SBOM downloaded', { tone: 'success' });
                              } catch (error) {
                                setExportError(error.message);
                              }
                            }}
                          >
                            <Download className="h-3.5 w-3.5" />
                            SBOM
                          </Button>
                          <Button asChild variant="outline" size="sm">
                            <Link to={`/results/${scan.scan_id}`}>
                              Open report
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Link>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete scan ${scan.scan_id.slice(0, 8)}`}
                            onClick={() => {
                              mutation.reset();
                              setDeleting(scan.scan_id);
                            }}
                          >
                            <Trash2 className="h-4 w-4 text-[var(--text-muted)] hover:text-rose-500" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-[var(--border-subtle)] px-4 sm:px-6 pb-5">
              {items.map((scan) => (
                <article
                  key={scan.scan_id}
                  className="flex flex-col justify-between gap-3 py-[var(--density-row-py)] first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 space-y-2">
                    <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent-primary)] cursor-pointer"
                        aria-label={`Compare scan ${scan.scan_id.slice(0, 8)} (mobile)`}
                        checked={compareIds.includes(scan.scan_id)}
                        disabled={!compareIds.includes(scan.scan_id) && compareIds.length >= 2}
                        onChange={(event) =>
                          setCompareIds((ids) =>
                            event.target.checked
                              ? [...ids, scan.scan_id]
                              : ids.filter((id) => id !== scan.scan_id)
                          )
                        }
                      />
                      Select for comparison
                    </label>
                    {scan.scan_name && (
                      <h2 className="font-display break-words text-sm font-semibold text-[var(--text-primary)]">
                        {scan.scan_name}
                      </h2>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                        #{scan.scan_id.slice(0, 8)}
                      </span>
                      <NeutralPill>{scan.source_type}</NeutralPill>
                      {(scan.summary?.vulnerable_dependencies ?? 0) > 0 && (
                        <Badge tone="vuln">{scan.summary.vulnerable_dependencies} confirmed</Badge>
                      )}
                      {(scan.summary?.versions?.unresolved ?? 0) > 0 && (
                        <Badge tone="uncertain">{scan.summary.versions.unresolved} version unknown</Badge>
                      )}
                      {(scan.summary?.registry?.not_found_public ?? 0) > 0 && (
                        <Badge tone="absent">{scan.summary.registry.not_found_public} not found</Badge>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {formatUtcTimestamp(scan.scanned_at)} · {scan.summary.total_dependencies} packages
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        setExportError('');
                        try {
                          await downloadSbom(scan.scan_id);
                          notify('CycloneDX SBOM downloaded', { tone: 'success' });
                        } catch (error) {
                          setExportError(error.message);
                        }
                      }}
                    >
                      <Download className="h-3.5 w-3.5" />
                      SBOM
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <Link to={`/results/${scan.scan_id}`}>
                        Open report
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {(history.data?.total || 0) > 20 && (
        <div className="flex items-center justify-between gap-3">
          <Button
            variant="outline"
            disabled={!filters.offset}
            onClick={() => setFilters((f) => ({ ...f, offset: Math.max(0, f.offset - f.limit) }))}
          >
            Previous
          </Button>
          <span className="font-mono text-xs text-[var(--text-secondary)]">
            Page {Math.floor(filters.offset / filters.limit) + 1}
          </span>
          <Button
            variant="outline"
            disabled={filters.offset + filters.limit >= history.data.total}
            onClick={() => setFilters((f) => ({ ...f, offset: f.offset + f.limit }))}
          >
            Next
          </Button>
        </div>
      )}

      <DrawerContent
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open && !mutation.isPending) setDeleting(null);
        }}
        title="Delete this saved scan?"
        description="This removes the report from your account. Download a copy first if you need to keep it."
      >
        <div className="space-y-4">
          {mutation.isError && (
            <Alert variant="error" title="Scan not deleted">
              {mutation.error.message}
            </Alert>
          )}
          <div className="flex flex-wrap gap-3">
            <Button
              variant="destructive"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate(deleting)}
            >
              {mutation.isPending ? 'Deleting…' : 'Delete scan'}
            </Button>
            <Button
              variant="outline"
              onClick={() => setDeleting(null)}
              disabled={mutation.isPending}
            >
              Keep scan
            </Button>
          </div>
        </div>
      </DrawerContent>
    </div>
  );
}
