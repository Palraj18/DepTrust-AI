import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, ExternalLink, Search, ShieldCheck } from 'lucide-react';
import { apiRequest } from '@/api/client';
import { useAuth } from '@/hooks/useAuth';
import { jobLabel } from '@/api/jobs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Badge, NeutralPill } from '@/components/ui/Badge';
import { Input, NativeSelect } from '@/components/ui/Input';
import { DrawerContent } from '@/components/ui/Dialog';

export function AdminPage() {
  const { user } = useAuth();
  const cache = useQueryClient();
  const [view, setView] = useState('overview');
  const [jobState, setJobState] = useState('');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [action, setAction] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const access = useQuery({
    queryKey: ['operations-access', user?.id],
    queryFn: async () => (await apiRequest('/api/v1/operations/access')).data,
    enabled: Boolean(user),
    retry: false,
  });
  const allowed = access.data?.role === 'admin';

  const data = useQuery({
    queryKey: ['admin', user?.id, view, search],
    queryFn: async () =>
      (
        await apiRequest(
          `/api/v1/admin/${view}${view === 'users' ? `?q=${encodeURIComponent(search)}` : ''}`
        )
      ).data,
    enabled: Boolean(allowed && (view !== 'users' || search)),
    refetchInterval: view === 'overview' || view === 'jobs' ? 15000 : false,
    retry: false,
  });

  const health = useQuery({
    queryKey: ['operations-health', user?.id],
    queryFn: async () => (await apiRequest('/api/v1/operations/health')).data,
    enabled: Boolean(allowed),
    refetchInterval: 30000,
    retry: false,
  });

  const execute = async () => {
    if (pending || !action) return;
    setPending(true);
    setError('');
    try {
      await apiRequest(`/api/v1/admin/actions/${action.action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target: action.target, role: action.role, confirmed: true }),
      });
      setAction(null);
      cache.invalidateQueries({ queryKey: ['admin', user.id] });
    } catch (failure) {
      setError(failure.message);
    } finally {
      setPending(false);
    }
  };

  if (access.isLoading) {
    return (
      <p role="status" className="text-xs text-[var(--text-secondary)]">
        Checking administrative accessâ€¦
      </p>
    );
  }
  if (!allowed) {
    return (
      <Alert variant="error" title="Administrator access required">
        Your current server-managed role does not permit this page.{' '}
        <Link className="underline" to="/dashboard">
          Return to Overview
        </Link>
      </Alert>
    );
  }

  const overview = data.data || {};

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge tone="uncertain">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              Operations Console
            </Badge>
          </div>
          <h1 className="font-editorial text-2xl sm:text-4xl font-extrabold tracking-tight">Administration</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Real operational metadata and trusted access controls. Private source and report contents are not exposed here.
          </p>
        </div>

        <Button asChild variant="ghost" size="sm">
          <Link to="/dashboard">Back to Overview</Link>
        </Button>
      </div>

      <nav aria-label="Administrative sections" className="flex flex-wrap gap-2">
        {['overview', 'users', 'jobs', 'audit'].map((value) => (
          <Button
            key={value}
            variant={view === value ? 'default' : 'outline'}
            size="sm"
            onClick={() => {
              setView(value);
              setError('');
            }}
          >
            {jobLabel(value)}
          </Button>
        ))}
      </nav>

      {(error || data.isError) && (
        <Alert variant="error" title="Administrative operation unavailable">
          {error || data.error.message}
        </Alert>
      )}

      {view === 'overview' && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ['registered_users', 'Registered users'],
              ['signed_in_last_24h', 'Users signed in during last 24h'],
              ['total_reports', 'Saved reports'],
              ['available_workers', 'Available workers'],
            ].map(([key, label]) => (
              <SpotlightCard key={key} className="p-4">
                <p className="text-xs text-[var(--text-secondary)]">{label}</p>
                <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
                  {overview[key] ?? 'Checking'}
                </p>
              </SpotlightCard>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                  <CardTitle>System health</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-xs sm:text-sm text-[var(--text-secondary)]">
                <p>
                  API: responding. Database:{' '}
                  <strong className="text-[var(--text-primary)]">
                    {health.data?.database ? 'connected' : 'checking'}
                  </strong>
                  .
                </p>
                <p>
                  Background worker:{' '}
                  <strong className="text-[var(--text-primary)]">
                    {health.data?.worker_available ? 'available' : 'unavailable or heartbeat stale'}
                  </strong>
                  . Optional Redis cache:{' '}
                  <strong className="text-[var(--text-primary)]">
                    {health.data?.redis_cache ? 'connected' : 'not connected'}
                  </strong>
                  .
                </p>
                <p>
                  Trusted active model:{' '}
                  <strong className="text-[var(--text-primary)]">
                    {health.data?.model_available ? 'available' : 'checking'}
                  </strong>
                  .
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Monitoring containers are optional. Their availability is not inferred from configuration files.
                </p>
                <a
                  href="http://localhost:3000"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] underline"
                >
                  Open local Grafana, if running
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>API activity since restart</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs sm:text-sm text-[var(--text-secondary)]">
                <p>
                  Rate-limited requests:{' '}
                  <span className="font-mono font-semibold text-[var(--text-primary)]">
                    {overview.telemetry?.rate_limited_requests ?? 'Checking'}
                  </span>
                </p>
                <p>
                  External service failures observed by the API:{' '}
                  <span className="font-mono font-semibold text-[var(--text-primary)]">
                    {overview.telemetry?.external_failures ?? 'Checking'}
                  </span>
                </p>
                <p>
                  Cache failures observed by the API:{' '}
                  <span className="font-mono font-semibold text-[var(--text-primary)]">
                    {overview.telemetry?.cache_unavailable ?? 'Checking'}
                  </span>
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Process counters reset on API restart. Worker outcomes remain in durable job attempts and the separate protected worker metrics.
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Job states</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-xs sm:text-sm sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(overview.jobs || {}).map(([state, count]) => (
                <div
                  key={state}
                  className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/45 px-3 py-2"
                >
                  <span>{jobLabel(state)}</span>
                  <span className="font-mono font-semibold">{count}</span>
                </div>
              ))}
              {!Object.keys(overview.jobs || {}).length && (
                <p className="text-[var(--text-secondary)]">No jobs recorded.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {view === 'users' && (
        <div className="space-y-4">
          <Card>
            <CardContent className="pt-5">
              <form
                className="flex flex-wrap gap-3 items-end"
                onSubmit={(event) => {
                  event.preventDefault();
                  setSearch(query.trim());
                }}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <label htmlFor="admin-user-search" className="block text-xs font-semibold">
                    Search users by email
                  </label>
                  <Input
                    id="admin-user-search"
                    maxLength={100}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="email fragment..."
                  />
                </div>
                <Button type="submit">
                  <Search className="h-3.5 w-3.5" />
                  Search users
                </Button>
              </form>
              {!search && (
                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                  Enter an email fragment to retrieve up to 50 matching accounts. Passwords and tokens are never displayed.
                </p>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-3 md:grid-cols-2">
            {Array.isArray(data.data) &&
              data.data.map((row) => (
                <Card key={row.id}>
                  <CardContent className="space-y-3 pt-5">
                    <div className="space-y-1">
                      <p className="break-all text-sm font-semibold">{row.email}</p>
                      <p className="break-all font-mono text-[11px] text-[var(--text-muted)]">{row.id}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone={row.confirmed ? 'exists' : 'suspicious'}>
                        {row.confirmed ? 'Email confirmed' : 'Email not confirmed'}
                      </Badge>
                      <NeutralPill>{row.role}</NeutralPill>
                      <Badge tone={row.disabled ? 'vuln' : 'exists'}>
                        {row.disabled ? 'Application access disabled' : 'Application access enabled'}
                      </Badge>
                      <NeutralPill className="font-mono">{row.job_count} jobs</NeutralPill>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setAction({
                            action: row.disabled ? 'enable' : 'disable',
                            target: row.id,
                            label: `${row.disabled ? 'Enable' : 'Disable'} application access for ${row.email}`,
                          })
                        }
                      >
                        {row.disabled ? 'Enable account' : 'Disable account'}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setAction({
                            action: 'role',
                            target: row.id,
                            role: row.role === 'admin' ? 'user' : 'admin',
                            label: `Change ${row.email} to ${row.role === 'admin' ? 'standard user' : 'administrator'}`,
                          })
                        }
                      >
                        Change role
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
          </div>
        </div>
      )}

      {view === 'jobs' && (
        <div className="space-y-3">
          <div className="max-w-xs space-y-1">
            <label htmlFor="admin-job-status" className="block text-xs font-semibold">
              Operational job status
            </label>
            <NativeSelect
              id="admin-job-status"
              value={jobState}
              onChange={(event) => setJobState(event.target.value)}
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
              ].map((state) => (
                <option value={state} key={state}>
                  {jobLabel(state)}
                </option>
              ))}
            </NativeSelect>
          </div>

          {Array.isArray(data.data) &&
            data.data
              .filter((row) => !jobState || row.state === jobState)
              .map((row) => (
                <Card key={row.id}>
                  <CardContent className="space-y-2 pt-5 text-xs sm:text-sm">
                    <p className="break-all font-mono text-xs text-[var(--text-muted)]">
                      Job {row.id}
                    </p>
                    <p className="font-medium">
                      {row.kind} Â· {jobLabel(row.state)} Â· {jobLabel(row.stage)} Â· attempt{' '}
                      {row.attempts}
                    </p>
                    <p className="break-all text-xs text-[var(--text-secondary)]">
                      Owner {row.user_id}; updated {new Date(row.updated_at).toLocaleString()}
                    </p>
                    {row.error_code && <p className="text-xs text-rose-500">{jobLabel(row.error_code)}</p>}
                    <div className="flex flex-wrap gap-2">
                      {['queued', 'running', 'retrying'].includes(row.state) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setAction({
                              action: 'cancel',
                              target: row.id,
                              label: `Request cancellation for job ${row.id.slice(0, 8)}`,
                            })
                          }
                        >
                          Cancel job
                        </Button>
                      )}
                      {row.state === 'failed' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setAction({
                              action: 'retry',
                              target: row.id,
                              label: `Retry job ${row.id.slice(0, 8)} if its input remains available`,
                            })
                          }
                        >
                          Retry eligible job
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
        </div>
      )}

      {view === 'audit' && (
        <Card>
          <CardHeader>
            <CardTitle>Administrative audit events</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {Array.isArray(data.data) &&
              data.data.map((row) => (
                <article
                  className="break-all rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 p-3 text-xs space-y-1"
                  key={row.id}
                >
                  <p className="font-mono font-semibold text-[var(--text-primary)]">
                    {new Date(row.at).toLocaleString()} Â· {jobLabel(row.action)}
                  </p>
                  <p className="text-[var(--text-secondary)]">
                    Actor: {row.actor || 'Trusted provisioning'} Â· target: {row.target || 'System'}
                  </p>
                </article>
              ))}
          </CardContent>
        </Card>
      )}

      <DrawerContent
        open={Boolean(action)}
        onOpenChange={(open) => {
          if (!open && !pending) setAction(null);
        }}
        title="Confirm administrative change"
        description="This changes application access or job state and records an audit event."
      >
        <div className="space-y-4">
          <p className="break-words text-sm">{action?.label}</p>
          {error && (
            <Alert variant="error" title="Change not applied">
              {error}
            </Alert>
          )}
          <div className="flex flex-wrap gap-3">
            <Button disabled={pending} onClick={execute}>
              {pending ? 'Applyingâ€¦' : 'Confirm change'}
            </Button>
            <Button variant="outline" disabled={pending} onClick={() => setAction(null)}>
              Keep current state
            </Button>
          </div>
        </div>
      </DrawerContent>
    </div>
  );
}
