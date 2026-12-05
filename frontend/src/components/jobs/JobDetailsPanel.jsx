import { Link } from 'react-router-dom';
import { Download, RefreshCw, X, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Progress } from '@/components/ui/Progress';
import { jobLabel, terminalJobStates } from '@/api/jobs';
import { JobExplanation } from './JobExplanation';

const timestamp = (value, missing) => (value ? new Date(value).toLocaleString() : missing);
const descriptions = {
  queued: 'Saved in the durable queue; waiting for a worker.',
  running: 'The worker is processing this job.',
  retrying: 'A retry is scheduled; the original input is retained temporarily.',
  cancellation_requested: 'Cancellation was requested. Waiting for the worker to acknowledge it.',
  completed: 'Processing completed successfully.',
  completed_partial: 'Processing finished with incomplete checks; review the report coverage.',
  failed: 'Processing failed. Retry is available only while the original temporary input remains eligible.',
  cancelled: 'The job was cancelled. Start a new scan if you want to run it again.',
  expired: 'The job or its temporary input expired. Resubmit the original input.',
};

function stateTone(state) {
  if (state === 'completed') return 'exists';
  if (state === 'completed_partial') return 'suspicious';
  if (state === 'failed' || state === 'expired') return 'vuln';
  if (state === 'cancelled' || state === 'cancellation_requested') return 'absent';
  return 'uncertain';
}

export function JobDetailsPanel({
  query,
  validId,
  userId,
  connection,
  showExplanation,
  onView,
  onClose,
  onAction,
  onDownload,
  pending,
  downloading,
}) {
  const row = query.data;
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="job-details-heading" className="font-display text-base font-semibold text-[var(--text-primary)]">
            Job details
          </h2>
          {row && (
            <p className="mt-0.5 break-all font-mono text-[11px] text-[var(--text-muted)]">
              Job {row.id}
            </p>
          )}
        </div>
        <Button size="sm" variant="outline" onClick={onClose}>
          <X className="h-3.5 w-3.5" />
          Close job details
        </Button>
      </div>

      {!validId ? (
        <Alert variant="error" title="Invalid job link">
          Choose a job from your list or open a valid job URL.
        </Alert>
      ) : query.isPending ? (
        <p role="status" className="text-xs text-[var(--text-secondary)]">
          Loading job details…
        </p>
      ) : query.isError ? (
        <Alert variant="error" title="Job details unavailable">
          <p>{query.error.message}</p>
          <Button
            size="sm"
            className="mt-2"
            onClick={() => query.refetch()}
            disabled={query.isFetching}
          >
            Reload job details
          </Button>
        </Alert>
      ) : (
        row && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <p className="break-words text-sm font-semibold text-[var(--text-primary)]">
                {row.scan_name || `${row.kind} job`}
              </p>
              <Badge tone={stateTone(row.state)}>{jobLabel(row.state)}</Badge>
            </div>

            <div className="space-y-1">
              <p role="status" className="text-xs text-[var(--text-primary)]">
                Status: <strong>{jobLabel(row.state)}</strong>. {descriptions[row.state]}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {terminalJobStates.has(row.state)
                  ? 'Final state received; live updates stopped.'
                  : connection === 'live'
                  ? 'Receiving live progress; polling remains available.'
                  : 'Connecting or reconnecting; polling remains active.'}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Execution stage: <strong>{jobLabel(row.stage)}</strong>
                </span>
                {row.total != null && (
                  <span className="font-mono font-medium">
                    {row.processed}/{row.total} processed
                  </span>
                )}
              </div>
              {row.total != null ? (
                row.total > 0 && (
                  <Progress
                    label="Processed work"
                    value={Math.min(row.processed, row.total)}
                    max={row.total}
                  />
                )
              ) : (
                <p className="text-[11px] text-[var(--text-muted)]">
                  A total has not been reported for this stage.
                </p>
              )}
            </div>

            <dl className="grid gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt className="text-[11px] text-[var(--text-muted)]">Submitted</dt>
                <dd className="mt-0.5 font-mono text-[var(--text-primary)]">
                  {timestamp(row.created_at, 'Not supplied')}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[var(--text-muted)]">Started</dt>
                <dd className="mt-0.5 font-mono text-[var(--text-primary)]">
                  {timestamp(row.started_at, 'Not started')}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[var(--text-muted)]">Last updated</dt>
                <dd className="mt-0.5 font-mono text-[var(--text-primary)]">
                  {timestamp(row.updated_at, 'Not supplied')}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[var(--text-muted)]">Finished</dt>
                <dd className="mt-0.5 font-mono text-[var(--text-primary)]">
                  {timestamp(row.completed_at, 'Not finished')}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[var(--text-muted)]">Execution attempts</dt>
                <dd className="mt-0.5 font-mono text-[var(--text-primary)]">
                  {row.attempts} of 3; {Math.max(0, row.attempts - 1)} retries attempted
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[var(--text-muted)]">Progress revision</dt>
                <dd className="mt-0.5 font-mono text-[var(--text-primary)]">
                  {row.version ?? 'Not supplied'}
                </dd>
              </div>
            </dl>

            {row.error_code && (
              <Alert variant="warning" title="Job diagnostic">
                {jobLabel(row.error_code)}.{' '}
                {row.can_retry
                  ? 'The temporary input is available for retry.'
                  : 'Resubmit the original input if you need another run.'}
              </Alert>
            )}

            <div className="flex flex-wrap gap-2 [&>*]:max-w-full [&>*]:whitespace-normal">
              <Button
                variant="outline"
                size="sm"
                disabled={query.isFetching}
                onClick={() => query.refetch()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {query.isFetching ? 'Refreshing…' : 'Refresh job details'}
              </Button>
              {['queued', 'retrying', 'running'].includes(row.state) && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={Boolean(pending)}
                  onClick={() => onAction(row, 'cancel')}
                >
                  <XCircle className="h-3.5 w-3.5" />
                  {pending === `cancel:${row.id}` ? 'Requesting cancellation…' : 'Request cancellation'}
                </Button>
              )}
              {row.can_retry && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={Boolean(pending)}
                  onClick={() => onAction(row, 'retry')}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {pending === `retry:${row.id}` ? 'Retrying…' : 'Retry job'}
                </Button>
              )}
              {row.report_id && (
                <Button asChild size="sm">
                  <Link to={`/results/${row.report_id}`}>Open completed report</Link>
                </Button>
              )}
              {row.kind === 'explain' &&
                row.source_report_id &&
                ['completed', 'completed_partial'].includes(row.state) && (
                  <Button size="sm" onClick={onView}>
                    {showExplanation ? 'SHAP explanation shown below' : 'View SHAP Explanation'}
                  </Button>
                )}
              {['sbom', 'explain'].includes(row.kind) &&
                row.source_report_id &&
                ['completed', 'completed_partial'].includes(row.state) && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={Boolean(downloading)}
                    onClick={() => onDownload(row)}
                  >
                    <Download className="h-3.5 w-3.5" />
                    {downloading === row.id
                      ? 'Preparing JSON…'
                      : `Download ${row.kind === 'explain' ? 'explanation' : 'SBOM'} JSON`}
                  </Button>
                )}
            </div>

            {showExplanation &&
              row.kind === 'explain' &&
              row.source_report_id &&
              ['completed', 'completed_partial'].includes(row.state) && (
                <div
                  id="job-explanation-entry"
                  tabIndex={-1}
                  className="scroll-mt-24 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
                >
                  <JobExplanation key={row.id} jobId={row.id} userId={userId} />
                </div>
              )}
          </div>
        )
      )}
    </>
  );
}
