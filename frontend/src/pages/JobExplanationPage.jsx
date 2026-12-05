import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Sparkles } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/api/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { PageLoader } from '@/components/ui/Skeleton';
import { JobExplanation } from '@/components/jobs/JobExplanation';

export function JobExplanationPage() {
  const { jobId } = useParams();
  const { user } = useAuth();
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  const validId = Boolean(jobId && /^[a-f0-9-]{36}$/i.test(jobId));
  const jobQuery = useQuery({
    queryKey: ['job', user?.id, jobId],
    queryFn: async () => (await apiRequest(`/api/v1/jobs/${jobId}`)).data,
    enabled: Boolean(user && validId),
    retry: false,
  });

  const handleDownload = async () => {
    setDownloading(true);
    setDownloadError('');
    try {
      const response = await apiRequest(`/api/v1/jobs/${jobId}/result`);
      const text = JSON.stringify(response.data, null, 2);
      const blob = new Blob([text], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `deptrust-shap-${jobId.slice(0, 8)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setDownloadError(err?.message || 'Unable to download explanation JSON.');
    } finally {
      setDownloading(false);
    }
  };

  if (!validId) {
    return (
      <Alert variant="error" title="Invalid Explanation Link">
        This job identifier is invalid. Return to Overview to pick a saved explanation job.
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="uncertain">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Dedicated SHAP Studio
            </Badge>
            <span className="font-mono text-[11px] text-[var(--text-muted)]">Job #{jobId.slice(0, 8)}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight">
            {jobQuery.data?.scan_name || 'SHAP Explanation Analysis'}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Full-screen mathematical attribution breakdown, decision boundary gauge, and feature glossary.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to={`/dashboard?job=${jobId}`}>
              <ArrowLeft className="h-3.5 w-3.5" />
              Overview & Jobs
            </Link>
          </Button>
          {jobQuery.data?.source_report_id && (
            <Button asChild variant="outline" size="sm">
              <Link to={`/results/${jobQuery.data.source_report_id}`}>Open Source Scan</Link>
            </Button>
          )}
          <Button size="sm" variant="secondary" disabled={downloading} onClick={handleDownload}>
            <Download className="h-3.5 w-3.5" />
            {downloading ? 'Preparing JSON...' : 'Download JSON'}
          </Button>
        </div>
      </div>

      {downloadError && (
        <Alert variant="error" title="Export Failed">
          {downloadError}
        </Alert>
      )}

      {jobQuery.isPending ? (
        <PageLoader label="Loading SHAP explanation workspace" />
      ) : (
        <JobExplanation jobId={jobId} userId={user?.id} />
      )}
    </div>
  );
}
