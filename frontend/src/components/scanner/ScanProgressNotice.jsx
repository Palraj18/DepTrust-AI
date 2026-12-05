import { useEffect, useState } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';

export function ScanProgressNotice({ isPending, sourceLabel }) {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!isPending) return undefined;
    const startedAt = Date.now();
    const timer = setInterval(() => {
      setElapsedMs(Date.now() - startedAt);
    }, 100);
    return () => {
      clearInterval(timer);
      setElapsedMs(0);
    };
  }, [isPending]);

  if (!isPending) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-cyan-500/35 bg-cyan-500/10 p-4 text-xs"
    >
      <div className="flex items-center gap-3">
        <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
        <div>
          <p className="font-semibold text-[var(--text-primary)]">
            Verifying {sourceLabel} against FastAPI scanner...
          </p>
          <p className="text-[var(--text-secondary)]">
            Querying public registry metadata and exact-version OSV advisories synchronously (60s backend deadline).
          </p>
        </div>
      </div>
      <span className="font-mono text-xs font-semibold text-[var(--accent-primary)] shrink-0">
        Elapsed: {(elapsedMs / 1000).toFixed(1)}s
      </span>
    </div>
  );
}

export function ScanErrorBanner({ error }) {
  if (!error) return null;
  return (
    <Alert variant="error" title={`Scan Request Failed (${error.code || 'error'})`}>
      <div className="space-y-1.5">
        <p className="flex items-center gap-1.5">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error.message}</span>
        </p>
        {error.retryAfter && (
          <p className="font-mono text-[11px]">
            Backend Retry-After header: {error.retryAfter}s
          </p>
        )}
        {Array.isArray(error.fields) && error.fields.length > 0 && (
          <ul className="list-disc pl-4 font-mono text-[11px]">
            {error.fields.map((f, idx) => (
              <li key={idx}>
                {Array.isArray(f.location) ? f.location.join('.') : 'field'}: {f.type}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Alert>
  );
}
