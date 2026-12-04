import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/api/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';

export function ArtifactJobs({ report }) {
  const { user } = useAuth(); const navigate = useNavigate(); const queries = useQueryClient();
  const [index, setIndex] = useState(0); const [pending, setPending] = useState(false); const [error, setError] = useState('');
  const capability = useQuery({ queryKey: ['job-capabilities'], queryFn: async () => (await apiRequest('/api/v1/operations/capabilities')).data, enabled: Boolean(user), staleTime: 60000, retry: false });
  if (!capability.data?.jobs_enabled || (!report.retrieved_from_history && report.persistence?.status !== 'saved')) return null;
  const queue = async (kind) => {
    if (pending) return; setPending(true); setError('');
    try {
      const { data } = await apiRequest(`/api/v1/jobs/artifacts/${kind}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ report_id: report.scan_id, result_index: index }) });
      queries.invalidateQueries({ queryKey: ['jobs', user.id] }); navigate(`/dashboard?job=${data.id}`);
    } catch (failure) { setError(failure.message); } finally { setPending(false); }
  };
  return <section aria-label="Background report artifacts" className="space-y-3 rounded-xl border border-[var(--border-subtle)] p-4"><p className="text-sm font-medium">Generate a private artifact in the background</p><p className="text-xs text-[var(--text-secondary)]">Track and cancel from the dashboard. Explanations use the currently active model; original report evidence stays unchanged.</p><div className="flex flex-wrap items-end gap-3"><Button size="sm" variant="outline" disabled={pending} onClick={() => queue('sbom')}>Queue SBOM</Button>{report.results.length > 0 && <><label className="min-w-0 max-w-full text-xs">Package to explain<select className="mt-1 block w-full max-w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2" value={index} onChange={(e) => setIndex(Number(e.target.value))}>{report.results.slice(0, 500).map((item, i) => <option value={i} key={i}>{item.dependency.name}</option>)}</select></label><Button size="sm" variant="outline" disabled={pending} onClick={() => queue('explain')}>Queue SHAP explanation</Button></>}</div>{pending && <p role="status" className="text-xs">Queuing artifact…</p>}{error && <Alert variant="error" title="Artifact could not be queued">{error}</Alert>}</section>;
}
