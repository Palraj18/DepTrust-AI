import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FileJson, Sparkles } from 'lucide-react';
import { apiRequest } from '@/api/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { NativeSelect } from '@/components/ui/Input';

export function ArtifactJobs({ report }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const [index, setIndex] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const capability = useQuery({
    queryKey: ['job-capabilities'],
    queryFn: async () => (await apiRequest('/api/v1/operations/capabilities')).data,
    enabled: Boolean(user),
    staleTime: 60000,
    retry: false,
  });

  if (
    !capability.data?.jobs_enabled ||
    (!report.retrieved_from_history && report.persistence?.status !== 'saved')
  ) {
    return null;
  }

  const queue = async (kind) => {
    if (pending) return;
    setPending(true);
    setError('');
    try {
      const { data } = await apiRequest(`/api/v1/jobs/artifacts/${kind}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': crypto.randomUUID(),
        },
        body: JSON.stringify({ report_id: report.scan_id, result_index: index }),
      });
      queries.invalidateQueries({ queryKey: ['jobs', user.id] });
      navigate(`/dashboard?job=${data.id}`);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setPending(false);
    }
  };

  return (
    <section
      aria-label="Background report artifacts"
      className="surface-card space-y-3 rounded-xl p-4 sm:p-5"
    >
      <div className="space-y-1">
        <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
          Generate a private artifact in the background
        </p>
        <p className="text-xs text-[var(--text-secondary)]">
          Track and cancel from the dashboard. Explanations use the currently active model; original report evidence stays unchanged.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <Button size="sm" variant="outline" disabled={pending} onClick={() => queue('sbom')}>
          <FileJson className="h-3.5 w-3.5" />
          Queue SBOM
        </Button>

        {report.results.length > 0 && (
          <>
            <div className="min-w-[200px] max-w-full flex-1 sm:flex-initial space-y-1">
              <label htmlFor="artifact-pkg-select" className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                Package to explain
              </label>
              <NativeSelect
                id="artifact-pkg-select"
                value={index}
                onChange={(e) => setIndex(Number(e.target.value))}
              >
                {report.results.slice(0, 500).map((item, i) => (
                  <option value={i} key={i}>
                    {item.dependency.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => queue('explain')}>
              <Sparkles className="h-3.5 w-3.5" />
              Queue SHAP explanation
            </Button>
          </>
        )}
      </div>

      {pending && (
        <p role="status" className="text-xs text-cyan-700 dark:text-cyan-400">
          Queuing artifact…
        </p>
      )}
      {error && (
        <Alert variant="error" title="Artifact could not be queued">
          {error}
        </Alert>
      )}
    </section>
  );
}
