import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { jobLabel, terminalJobStates } from '@/api/jobs';
import { JobExplanation } from './JobExplanation';

const timestamp = (value, missing) => value ? new Date(value).toLocaleString() : missing;
const descriptions = {
  queued: 'Saved in the durable queue; waiting for a worker.', running: 'The worker is processing this job.',
  retrying: 'A retry is scheduled; the original input is retained temporarily.',
  cancellation_requested: 'Cancellation was requested. Waiting for the worker to acknowledge it.',
  completed: 'Processing completed successfully.', completed_partial: 'Processing finished with incomplete checks; review the report coverage.',
  failed: 'Processing failed. Retry is available only while the original temporary input remains eligible.',
  cancelled: 'The job was cancelled. Start a new scan if you want to run it again.', expired: 'The job or its temporary input expired. Resubmit the original input.',
};

export function JobDetailsPanel({ query, validId, userId, connection, showExplanation, onView, onClose, onAction, onDownload, pending, downloading }) {
  const row = query.data;
  return <>
    <div className="flex flex-wrap items-start justify-between gap-3"><h2 id="job-details-heading" className="text-base font-semibold">Job details</h2><Button size="sm" variant="outline" onClick={onClose}>Close job details</Button></div>
    {!validId ? <Alert variant="error" title="Invalid job link">Choose a job from your list or open a valid job URL.</Alert>
      : query.isPending ? <p role="status">Loading job details…</p>
        : query.isError ? <Alert variant="error" title="Job details unavailable"><p>{query.error.message}</p><Button size="sm" onClick={() => query.refetch()} disabled={query.isFetching}>Reload job details</Button></Alert>
          : row && <>
            <p className="break-all text-xs text-[var(--text-secondary)]">Job {row.id}</p>
            <p className="break-words font-medium">{row.scan_name || `${row.kind} job`}</p>
            <p role="status" className="text-sm">Status: <strong>{jobLabel(row.state)}</strong>. {descriptions[row.state]}</p>
            <p className="text-xs text-[var(--text-secondary)]">{terminalJobStates.has(row.state) ? 'Final state received; live updates stopped.' : connection === 'live' ? 'Receiving live progress; polling remains available.' : 'Connecting or reconnecting; polling remains active.'}</p>
            <div className="space-y-2 text-sm"><p>Execution stage: <strong>{jobLabel(row.stage)}</strong></p>{row.total != null ? <><p>{row.processed}/{row.total} processed</p>{row.total > 0 && <progress className="w-full" aria-label="Processed work" value={Math.min(row.processed, row.total)} max={row.total} />}</> : <p className="text-xs">A total has not been reported for this stage.</p>}</div>
            <dl className="grid gap-3 text-xs sm:grid-cols-2">
              <div><dt>Submitted</dt><dd>{timestamp(row.created_at, 'Not supplied')}</dd></div>
              <div><dt>Started</dt><dd>{timestamp(row.started_at, 'Not started')}</dd></div>
              <div><dt>Last updated</dt><dd>{timestamp(row.updated_at, 'Not supplied')}</dd></div>
              <div><dt>Finished</dt><dd>{timestamp(row.completed_at, 'Not finished')}</dd></div>
              <div><dt>Execution attempts</dt><dd>{row.attempts} of 3; {Math.max(0, row.attempts - 1)} retries attempted</dd></div>
              <div><dt>Progress revision</dt><dd>{row.version ?? 'Not supplied'}</dd></div>
            </dl>
            {row.error_code && <Alert variant="warning" title="Job diagnostic">{jobLabel(row.error_code)}. {row.can_retry ? 'The temporary input is available for retry.' : 'Resubmit the original input if you need another run.'}</Alert>}
            <div className="flex flex-wrap gap-2 [&>*]:max-w-full [&>*]:whitespace-normal">
              <Button variant="outline" size="sm" disabled={query.isFetching} onClick={() => query.refetch()}>{query.isFetching ? 'Refreshing…' : 'Refresh job details'}</Button>
              {['queued', 'retrying', 'running'].includes(row.state) && <Button size="sm" variant="outline" disabled={Boolean(pending)} onClick={() => onAction(row, 'cancel')}>{pending === `cancel:${row.id}` ? 'Requesting cancellation…' : 'Request cancellation'}</Button>}
              {row.can_retry && <Button size="sm" variant="outline" disabled={Boolean(pending)} onClick={() => onAction(row, 'retry')}>{pending === `retry:${row.id}` ? 'Retrying…' : 'Retry job'}</Button>}
              {row.report_id && <Button asChild size="sm"><Link to={`/results/${row.report_id}`}>Open completed report</Link></Button>}
              {row.kind === 'explain' && row.source_report_id && ['completed', 'completed_partial'].includes(row.state) && <Button size="sm" onClick={onView}>{showExplanation ? 'SHAP explanation shown below' : 'View SHAP Explanation'}</Button>}
              {['sbom', 'explain'].includes(row.kind) && row.source_report_id && ['completed', 'completed_partial'].includes(row.state) && <Button size="sm" variant="outline" disabled={Boolean(downloading)} onClick={() => onDownload(row)}>{downloading === row.id ? 'Preparing JSON…' : `Download ${row.kind === 'explain' ? 'explanation' : 'SBOM'} JSON`}</Button>}
            </div>
            {showExplanation && row.kind === 'explain' && row.source_report_id && ['completed', 'completed_partial'].includes(row.state) && <div id="job-explanation-entry" tabIndex={-1} className="scroll-mt-24 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"><JobExplanation key={row.id} jobId={row.id} userId={userId} /></div>}
          </>}
  </>;
}
