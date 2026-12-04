import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/api/client';
import { jobLabel, terminalJobStates, watchJob } from '@/api/jobs';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';

export function JobManagement() {
  const { user } = useAuth(); const cache = useQueryClient(); const [params, setParams] = useSearchParams();
  const selected = params.get('job'); const [connection, setConnection] = useState('polling'); const [query, setQuery] = useState(''); const [filter, setFilter] = useState(''); const [error, setError] = useState(''); const [pending, setPending] = useState(''); const [now, setNow] = useState(Date.now);
  const capability = useQuery({ queryKey: ['job-capabilities'], queryFn: async () => (await apiRequest('/api/v1/operations/capabilities')).data, enabled: Boolean(user), staleTime: 60000, retry: false });
  const enabled = Boolean(user && capability.data?.jobs_enabled);
  const key = ['jobs', user?.id];
  const jobs = useQuery({ queryKey: key, queryFn: async () => (await apiRequest('/api/v1/jobs')).data, enabled, refetchInterval: connection === 'live' ? 15000 : 5000, retry: false });
  const access = useQuery({ queryKey: ['operations-access', user?.id], queryFn: async () => (await apiRequest('/api/v1/operations/access')).data, enabled, staleTime: 60000, retry: false });
  const health = useQuery({ queryKey: ['operations-health', user?.id], queryFn: async () => (await apiRequest('/api/v1/operations/health')).data, enabled, refetchInterval: 30000, retry: false });
  useEffect(() => { if (!enabled) return; const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, [enabled]);
  useEffect(() => {
    if (!enabled || !selected || !/^[a-f0-9-]{36}$/i.test(selected)) return;
    const controller = new AbortController();
    void watchJob(selected, controller.signal, (row) => {
      cache.setQueryData(['jobs', user.id], (old) => ({ ...(old || {}), items: [row, ...(old?.items || []).filter((item) => item.id !== row.id)] }));
      if (terminalJobStates.has(row.state)) {
        cache.invalidateQueries({ queryKey: ['history', user.id] }); cache.invalidateQueries({ queryKey: ['dashboard', user.id] });
      }
    }, setConnection);
    return () => controller.abort();
  }, [enabled, selected, user?.id, cache]);
  if (!enabled) return null;
  const rows = jobs.data?.items || [];
  const visible = rows.filter((r) => (!filter || r.state === filter) && (!query || `${r.scan_name || ''} ${r.id} ${r.kind}`.toLowerCase().includes(query.toLowerCase())));
  const act = async (row, action) => {
    if (pending) return; setPending(row.id); setError('');
    try { const { data } = await apiRequest(`/api/v1/jobs/${row.id}/${action}`, { method: 'POST' }); setParams({ job: data.id }, { replace: true }); await jobs.refetch(); }
    catch (failure) { setError(failure.message); } finally { setPending(''); }
  };
  const input = 'mt-1 block w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2 text-sm';
  return <Card id="background-jobs"><CardHeader><div className="flex flex-wrap justify-between gap-3"><CardTitle>Background scans</CardTitle><div className="flex flex-wrap gap-2"><Button asChild size="sm"><Link to="/scanner">Start a scan</Link></Button>{access.data?.role === 'admin' && <Button asChild size="sm" variant="outline"><Link to="/admin">Administration</Link></Button>}</div></div><p className="text-xs text-[var(--text-secondary)]">{rows.filter((r) => r.state === 'queued' || r.state === 'retrying').length} queued, {rows.filter((r) => ['running', 'cancellation_requested'].includes(r.state)).length} active in your latest 100 jobs. {selected ? `Progress: ${connection === 'live' ? 'live connection' : 'reconnecting; polling remains active'}.` : 'Select a job to follow live progress.'}</p><p className="text-xs text-[var(--text-secondary)]">Worker: {health.data ? health.data.worker_available ? 'available' : 'not currently available; queued jobs remain saved' : 'checking'}. Redis cache: {health.data?.redis_cache ? 'connected' : 'optional cache unavailable; database limits remain active'}.</p></CardHeader><CardContent className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Search background jobs<input className={input} value={query} onChange={(e) => setQuery(e.target.value)} maxLength={80} /></label><label className="text-sm">Job status filter<select className={input} value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">All statuses</option>{['queued', 'running', 'retrying', 'completed', 'completed_partial', 'failed', 'cancellation_requested', 'cancelled', 'expired'].map((value) => <option key={value} value={value}>{jobLabel(value)}</option>)}</select></label></div>
    {(error || jobs.isError) && <Alert variant="error" title="Job operation unavailable">{error || jobs.error.message}</Alert>}
    {!rows.length && !jobs.isLoading && <p className="text-sm text-[var(--text-secondary)]">No background jobs yet. Enable background processing on the scanner to queue one.</p>}
    {visible.map((row) => <article key={row.id} className={`space-y-3 rounded-xl border p-4 ${row.id === selected ? 'border-[var(--accent-primary)]' : 'border-[var(--border-subtle)]'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words font-semibold">{row.scan_name || `${row.kind} scan`}</h3><p className="break-words text-xs text-[var(--text-secondary)]">#{row.id.slice(0, 8)} · {jobLabel(row.state)} · attempt {row.attempts}/3</p></div><Button size="sm" variant="outline" onClick={() => setParams({ job: row.id }, { replace: true })}>Track progress</Button></div>
      <p className="text-sm" role={row.id === selected ? 'status' : undefined}>{jobLabel(row.stage)}{row.total != null ? `: ${row.processed}/${row.total} processed` : !terminalJobStates.has(row.state) ? '…' : ''}</p>
      <p className="text-xs text-[var(--text-muted)]">Submitted {new Date(row.created_at).toLocaleString()}. Elapsed since submission: {Math.max(0, Math.floor(((row.completed_at ? Date.parse(row.completed_at) : now) - Date.parse(row.created_at)) / 1000))}s.{row.started_at && <> Processing time: {Math.max(0, Math.floor(((row.completed_at ? Date.parse(row.completed_at) : now) - Date.parse(row.started_at)) / 1000))}s.</>}</p>
      {row.error_code && <p className="text-xs">{jobLabel(row.error_code)}. {row.can_retry ? 'The temporary input remains available for retry.' : 'Resubmit your original input if retry is unavailable.'}</p>}
      {row.state === 'completed_partial' && <p className="text-xs">Some extraction or service checks were incomplete. Open the report to review coverage.</p>}
      <div className="flex flex-wrap gap-2">{['queued', 'retrying', 'running'].includes(row.state) && <Button variant="outline" size="sm" disabled={Boolean(pending)} onClick={() => act(row, 'cancel')}>Request cancellation</Button>}{row.can_retry && <Button variant="outline" size="sm" disabled={Boolean(pending)} onClick={() => act(row, 'retry')}>Retry job</Button>}{row.report_id && <Button asChild size="sm"><Link to={`/results/${row.report_id}`}>Open completed report</Link></Button>}{['sbom', 'explain'].includes(row.kind) && row.source_report_id && ['completed', 'completed_partial'].includes(row.state) && <Button size="sm" variant="outline" onClick={async () => { try { const { data } = await apiRequest(`/api/v1/jobs/${row.id}/result`); const a = document.createElement('a'); const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); a.href = url; a.download = `deptrust-${row.kind}-${row.id}.json`; a.click(); URL.revokeObjectURL(url); } catch (e) { setError(e.message); } }}>Download {row.kind === 'sbom' ? 'SBOM' : 'explanation'}</Button>}</div>
    </article>)}
  </CardContent></Card>;
}
