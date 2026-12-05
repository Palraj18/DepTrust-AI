import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, Clock, Download, FileSearch, Play, RefreshCw, Search, ShieldCheck, XCircle } from 'lucide-react';
import { apiRequest } from '@/api/client';
import { jobLabel, terminalJobStates, watchJob } from '@/api/jobs';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Badge, NeutralPill } from '@/components/ui/Badge';
import { Input, NativeSelect } from '@/components/ui/Input';
import { JobDetailsPanel } from './JobDetailsPanel';

function stateTone(state) {
  if (state === 'completed') return 'exists';
  if (state === 'completed_partial') return 'suspicious';
  if (state === 'failed' || state === 'expired') return 'vuln';
  if (state === 'cancelled' || state === 'cancellation_requested') return 'absent';
  return 'uncertain';
}

export function JobManagement() {
  const { user } = useAuth();
  const cache = useQueryClient();
  const [params, setParams] = useSearchParams();
  const selected = params.get('job');
  const detailsRef = useRef(null);
  const [connection, setConnection] = useState({ id: null, mode: 'polling' });
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState('');
  const [now, setNow] = useState(Date.now);
  const [downloading, setDownloading] = useState('');

  const validId = Boolean(selected && /^[a-f0-9-]{36}$/i.test(selected));
  const connectionMode = connection.id === selected ? connection.mode : 'polling';
  const showExplanation = params.get('view') === 'explanation';

  const capability = useQuery({
    queryKey: ['job-capabilities'],
    queryFn: async () => (await apiRequest('/api/v1/operations/capabilities')).data,
    enabled: Boolean(user),
    staleTime: 60000,
    retry: false,
  });
  const enabled = Boolean(user && capability.data?.jobs_enabled);
  const key = ['jobs', user?.id];

  const jobs = useQuery({
    queryKey: key,
    queryFn: async () => (await apiRequest('/api/v1/jobs')).data,
    enabled,
    refetchInterval: connectionMode === 'live' ? 15000 : 5000,
    retry: false,
  });
  const access = useQuery({
    queryKey: ['operations-access', user?.id],
    queryFn: async () => (await apiRequest('/api/v1/operations/access')).data,
    enabled,
    staleTime: 60000,
    retry: false,
  });
  const health = useQuery({
    queryKey: ['operations-health', user?.id],
    queryFn: async () => (await apiRequest('/api/v1/operations/health')).data,
    enabled,
    refetchInterval: 30000,
    retry: false,
  });
  const detailKey = ['job', user?.id, selected];
  const detail = useQuery({
    queryKey: detailKey,
    queryFn: async () => (await apiRequest(`/api/v1/jobs/${selected}`)).data,
    enabled: enabled && validId,
    retry: false,
    refetchInterval: (q) =>
      terminalJobStates.has(q.state.data?.state) || [401, 403, 404].includes(q.state.error?.status)
        ? false
        : connectionMode === 'live'
        ? 15000
        : 3000,
  });

  const stopped =
    terminalJobStates.has(detail.data?.state) || [401, 403, 404].includes(detail.error?.status);
  const hasDetail = Boolean(detail.data);

  const focusDetails = (explanation = false) => {
    const target = explanation
      ? document.getElementById('job-explanation-entry') || detailsRef.current
      : detailsRef.current;
    target?.scrollIntoView?.({ block: 'start', behavior: 'instant' });
    target?.focus({ preventScroll: true });
  };

  const track = (id, explanation = false) => {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.set('job', id);
        if (explanation) next.set('view', 'explanation');
        else next.delete('view');
        return next;
      },
      { replace: true }
    );
    if (id === selected) focusDetails(explanation);
  };

  const close = () =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete('job');
        next.delete('view');
        return next;
      },
      { replace: true }
    );

  useEffect(() => {
    if (enabled && selected) {
      const timer = setTimeout(() => {
        const target = showExplanation
          ? document.getElementById('job-explanation-entry') || detailsRef.current
          : detailsRef.current;
        target?.scrollIntoView?.({ block: 'start', behavior: 'instant' });
        target?.focus({ preventScroll: true });
      }, 0);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [enabled, selected, showExplanation, hasDetail]);

  useEffect(() => {
    if (!enabled) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !validId || !hasDetail || stopped) return undefined;
    const controller = new AbortController();
    void watchJob(
      selected,
      controller.signal,
      (row) => {
        cache.setQueryData(['job', user.id, selected], row);
        cache.setQueryData(['jobs', user.id], (old) => ({
          ...(old || {}),
          items: [row, ...(old?.items || []).filter((item) => item.id !== row.id)].slice(0, 100),
        }));
        if (terminalJobStates.has(row.state)) {
          cache.invalidateQueries({ queryKey: ['history', user.id] });
          cache.invalidateQueries({ queryKey: ['dashboard', user.id] });
        }
      },
      (mode) => setConnection({ id: selected, mode })
    );
    return () => controller.abort();
  }, [enabled, validId, selected, user?.id, cache, stopped, hasDetail]);

  if (user && capability.isPending) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Background scans</CardTitle>
        </CardHeader>
        <CardContent>
          <p role="status" className="text-xs text-[var(--text-secondary)]">
            Checking background job availability...
          </p>
        </CardContent>
      </Card>
    );
  }

  if (user && capability.isError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Background scans</CardTitle>
        </CardHeader>
        <CardContent>
          <Alert variant="error" title="Background jobs unavailable">
            <p>{capability.error.message}</p>
            <Button
              size="sm"
              className="mt-2"
              disabled={capability.isFetching}
              onClick={() => capability.refetch()}
            >
              Check availability again
            </Button>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  if (!enabled) return null;

  const rows = jobs.data?.items || [];
  const visible = rows.filter(
    (r) =>
      (!filter || r.state === filter) &&
      (!query || `${r.scan_name || ''} ${r.id} ${r.kind}`.toLowerCase().includes(query.toLowerCase()))
  );

  const act = async (row, action) => {
    if (pending) return;
    setPending(`${action}:${row.id}`);
    setError('');
    try {
      const { data } = await apiRequest(`/api/v1/jobs/${row.id}/${action}`, { method: 'POST' });
      cache.setQueryData(['job', user.id, data.id], data);
      track(data.id);
      await jobs.refetch();
      await cache.invalidateQueries({ queryKey: ['job', user.id, data.id] });
    } catch (failure) {
      setError(failure.message);
    } finally {
      setPending('');
    }
  };

  const download = async (row) => {
    if (downloading) return;
    setDownloading(row.id);
    setError('');
    try {
      const { data } = await apiRequest(`/api/v1/jobs/${row.id}/result`);
      const anchor = document.createElement('a');
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      );
      anchor.href = url;
      anchor.download = `deptrust-${row.kind}-${row.id}.json`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setDownloading('');
    }
  };

  const queuedCount = rows.filter((r) => r.state === 'queued' || r.state === 'retrying').length;
  const activeCount = rows.filter((r) => ['running', 'cancellation_requested'].includes(r.state)).length;

  return (
    <Card id="background-jobs">
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>Background scans</CardTitle>
              <NeutralPill className="font-mono text-[11px]">
                {queuedCount} queued · {activeCount} active
              </NeutralPill>
            </div>
            <CardDescription>
              {selected
                ? `Progress: ${
                    stopped
                      ? 'final state received'
                      : connectionMode === 'live'
                      ? 'live connection'
                      : 'reconnecting; polling remains active'
                  }.`
                : 'Select a job to follow live progress across browser refreshes.'}
            </CardDescription>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm">
              <Link to="/scanner">
                <Play className="h-3.5 w-3.5" />
                Start a scan
              </Link>
            </Button>
            {access.data?.role === 'admin' && (
              <Button asChild size="sm" variant="outline">
                <Link to="/admin">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Administration
                </Link>
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2 py-1">
            <Activity
              className={`h-3 w-3 ${health.data?.worker_available ? 'text-emerald-500' : 'text-amber-500'}`}
              aria-hidden="true"
            />
            Worker:{' '}
            {health.data
              ? health.data.worker_available
                ? 'available'
                : 'not currently available; queued jobs remain saved'
              : 'checking'}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2 py-1">
            Redis cache:{' '}
            {health.data?.redis_cache
              ? 'connected'
              : 'optional cache unavailable; database limits remain active'}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {selected && (
          <section
            id="job-details"
            role="region"
            aria-labelledby="job-details-heading"
            tabIndex={-1}
            ref={detailsRef}
            className="min-w-0 scroll-mt-24 space-y-4 break-words rounded-2xl border-2 border-[var(--accent-primary)]/75 bg-[var(--bg-surface-elevated)]/45 p-4 sm:p-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] [overflow-wrap:anywhere]"
          >
            <JobDetailsPanel
              query={detail}
              validId={validId}
              userId={user.id}
              connection={connectionMode}
              showExplanation={showExplanation}
              onView={() => track(selected, true)}
              onClose={close}
              onAction={act}
              onDownload={download}
              pending={pending}
              downloading={downloading}
            />
          </section>
        )}

        {jobs.isPending && (
          <div role="status" className="space-y-3">
            <span className="text-xs text-[var(--text-secondary)]">Loading background jobs...</span>
            <div className="h-24 rounded-2xl border border-[var(--border-subtle)] skeleton-shimmer" />
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="bg-jobs-search" className="block text-xs font-medium text-[var(--text-secondary)]">
              Search background jobs
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <Input
                id="bg-jobs-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                maxLength={80}
                placeholder="Name, job ID, or kind..."
                className="pl-8"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="bg-jobs-filter" className="block text-xs font-medium text-[var(--text-secondary)]">
              Job status filter
            </label>
            <NativeSelect
              id="bg-jobs-filter"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              {[
                'queued',
                'running',
                'retrying',
                'completed',
                'completed_partial',
                'failed',
                'cancellation_requested',
                'cancelled',
                'expired',
              ].map((value) => (
                <option key={value} value={value}>
                  {jobLabel(value)}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>

        {(error || jobs.isError) && (
          <Alert variant="error" title="Job operation unavailable">
            {error || jobs.error.message}
          </Alert>
        )}

        {!rows.length && !jobs.isLoading && !jobs.isError && (
          <p className="rounded-xl border border-dashed border-[var(--border-strong)] p-5 text-center text-xs text-[var(--text-secondary)]">
            No background jobs yet. Enable background processing on the scanner to queue one.
          </p>
        )}

        {rows.length > 0 && !visible.length && (
          <p className="text-xs text-[var(--text-secondary)]">
            No jobs match these filters. Selected job details remain available above.
          </p>
        )}

        <div className="space-y-3">
          {visible.map((row) => {
            const isSelected = row.id === selected;
            const isTerminal = terminalJobStates.has(row.state);
            const isActive = ['queued', 'retrying', 'running', 'cancellation_requested'].includes(row.state);
            const isCompleted = row.state === 'completed' || row.state === 'completed_partial';
            return (
              <article
                key={row.id}
                className={`space-y-2.5 rounded-2xl border p-4 transition-colors ${
                  isSelected
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]/35'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="status-pulse-dot h-2 w-2 shrink-0 rounded-full bg-[var(--accent-primary)]"
                        />
                      )}
                      <h3 className="break-words text-sm font-semibold text-[var(--text-primary)]">
                        {row.scan_name || `${row.kind} scan`}
                      </h3>
                      <Badge tone={stateTone(row.state)}>{jobLabel(row.state)}</Badge>
                    </div>
                    <p className="break-words font-mono text-[11px] text-[var(--text-muted)]">
                      #{row.id.slice(0, 8)} · {row.kind} · attempt {row.attempts}/3
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant={isActive || isSelected ? 'default' : 'ghost'}
                      aria-controls="job-details"
                      aria-expanded={isSelected}
                      onClick={() => track(row.id)}
                    >
                      <FileSearch className="h-3.5 w-3.5" />
                      Track progress
                    </Button>
                  </div>
                </div>

                <p className="text-xs font-medium text-[var(--text-primary)]" role={isSelected ? 'status' : undefined}>
                  {jobLabel(row.stage)}
                  {row.total != null
                    ? `: ${row.processed}/${row.total} processed`
                    : !isTerminal
                    ? '…'
                    : ''}
                </p>

                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    Submitted {new Date(row.created_at).toLocaleString()}
                  </span>
                  <span>
                    Elapsed: {Math.max(0, Math.floor(((row.completed_at ? Date.parse(row.completed_at) : now) - Date.parse(row.created_at)) / 1000))}s
                  </span>
                  {row.started_at && (
                    <span>
                      Processing: {Math.max(0, Math.floor(((row.completed_at ? Date.parse(row.completed_at) : now) - Date.parse(row.started_at)) / 1000))}s
                    </span>
                  )}
                </p>

                {row.error_code && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">
                    {jobLabel(row.error_code)}.{' '}
                    {row.can_retry
                      ? 'The temporary input remains available for retry.'
                      : 'Resubmit your original input if retry is unavailable.'}
                  </p>
                )}

                {row.state === 'completed_partial' && (
                  <p className="text-xs text-amber-700 dark:text-amber-300">
                    Some extraction or service checks were incomplete. Open the report to review coverage.
                  </p>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  {isActive && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={Boolean(pending)}
                      onClick={() => act(row, 'cancel')}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      {pending === `cancel:${row.id}` ? 'Requesting cancellation...' : 'Request cancellation'}
                    </Button>
                  )}
                  {row.can_retry && (
                    <Button
                      variant="default"
                      size="sm"
                      disabled={Boolean(pending)}
                      onClick={() => act(row, 'retry')}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      {pending === `retry:${row.id}` ? 'Retrying...' : 'Retry job'}
                    </Button>
                  )}
                  {row.report_id && (
                    <Button asChild size="sm">
                      <Link to={`/results/${row.report_id}`}>Open completed report</Link>
                    </Button>
                  )}
                  {['sbom', 'explain'].includes(row.kind) &&
                    row.source_report_id &&
                    isCompleted && (
                      <>
                        {row.kind === 'explain' && (
                          <>
                            <Button size="sm" onClick={() => track(row.id, true)}>
                              View SHAP Explanation
                            </Button>
                            <Button asChild size="sm" variant="secondary">
                              <Link to={`/jobs/${row.id}/explanation`}>Full Studio</Link>
                            </Button>
                          </>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={Boolean(downloading)}
                          onClick={() => download(row)}
                        >
                          <Download className="h-3.5 w-3.5" />
                          {downloading === row.id
                            ? 'Preparing JSON...'
                            : `Download ${row.kind === 'sbom' ? 'SBOM' : 'explanation'}`}
                        </Button>
                      </>
                    )}
                </div>
              </article>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
