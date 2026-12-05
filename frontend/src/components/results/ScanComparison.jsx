import { useState } from 'react';
import { GitCompare, X } from 'lucide-react';
import { apiRequest } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Card, CardContent } from '@/components/ui/Card';
import { NeutralPill } from '@/components/ui/Badge';

export function ScanComparison({ ids, clear }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const compare = async () => {
    setPending(true);
    setError('');
    try {
      setResult(
        (
          await apiRequest('/api/v1/scans/compare', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ before: ids[0], after: ids[1] }),
          })
        ).data
      );
    } catch (failure) {
      setError(failure.message);
    } finally {
      setPending(false);
    }
  };

  return (
    <Card glass>
      <CardContent className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <GitCompare className="h-4 w-4 text-[var(--accent-primary)] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Select two of your reports to compare. First selected is the earlier side; timestamps and changing evidence remain explicit.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              disabled={ids.length !== 2 || pending}
              onClick={compare}
            >
              <GitCompare className="h-3.5 w-3.5" />
              {pending ? 'Comparingâ€¦' : `Compare selected scans (${ids.length}/2)`}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                clear();
                setResult(null);
              }}
            >
              <X className="h-3.5 w-3.5" />
              Clear comparison
            </Button>
          </div>
        </div>

        {error && (
          <Alert variant="error" title="Comparison unavailable">
            {error}
          </Alert>
        )}

        {result && (
          <div role="region" aria-label="Scan comparison results" className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
            <p className="break-words font-mono text-xs text-[var(--text-secondary)]">
              {result.before_time} â†’ {result.after_time}
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ['added', 'Added dependencies'],
                ['removed', 'Removed dependencies'],
                ['updated', 'Updated dependencies'],
                ['evidence_changes', 'Changed evidence / models'],
              ].map(([key, title]) => (
                <div
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-xs space-y-2"
                  key={key}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-semibold text-[var(--text-primary)]">{title}</h3>
                    <NeutralPill className="font-mono">{result[key].length}</NeutralPill>
                  </div>
                  <h3 className="sr-only">
                    {title}: {result[key].length}
                  </h3>
                  {result[key].length > 0 ? (
                    <ul className="space-y-1.5 font-mono text-[11px] text-[var(--text-secondary)]">
                      {result[key].map((r, i) => (
                        <li key={i} className="break-words">
                          {r.ecosystem} / {r.name}
                          {r.before ? `: ${r.before.join(', ')} â†’ ${r.after.join(', ')}` : ''}
                          {r.new_advisory_matches?.length
                            ? `; new matching advisories: ${r.new_advisory_matches.join(', ')}`
                            : ''}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[11px] text-[var(--text-muted)]">No differences recorded.</p>
                  )}
                </div>
              ))}
            </div>

            <p className="font-mono text-xs text-[var(--text-primary)]">
              Evidenced graph edges added: {result.graph_edges_added.length}; removed:{' '}
              {result.graph_edges_removed.length}.
            </p>

            <div className="space-y-1">
              {result.limitations.map((line) => (
                <p className="text-xs text-[var(--text-secondary)]" key={line}>
                  â€¢ {line}
                </p>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
