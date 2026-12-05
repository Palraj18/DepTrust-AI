import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Clock, ExternalLink, Info, Lightbulb, Lock, ScanSearch } from 'lucide-react';
import { MLAssessment } from '@/components/results/MLAssessment';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge, NeutralPill } from '@/components/ui/Badge';
import { Alert, EmptyState } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { NativeSelect } from '@/components/ui/Input';
import { RuleContributionsChart } from '@/components/charts/RuleContributionsChart';
import { SeverityBadge } from '@/components/results/StatusBadges';
import { useScanSession } from '@/hooks/useScanSession';
import { FINDING_TYPE_LABELS } from '@/utils/classification';
import { formatCacheAge, formatUtcTimestamp, isSafeHttpUrl, shortDigest } from '@/utils/formatters';

export function ExplainabilityPage() {
  const { activeReport } = useScanSession();
  const [selectedIndex, setSelectedIndex] = useState(0);

  const ruleFrequency = useMemo(() => {
    if (!activeReport?.results) return [];
    const counts = new Map();
    for (const item of activeReport.results) {
      for (const f of item.findings || []) {
        counts.set(f.rule_id, (counts.get(f.rule_id) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([ruleId, count]) => ({ ruleId, count }))
      .sort((a, b) => b.count - a.count);
  }, [activeReport]);

  if (!activeReport) {
    return (
      <EmptyState
        icon={Lightbulb}
        title="No Active Scan for Explainability Analysis"
        description="Run a scan to inspect deterministic rule contributions, evidence provenance, confidence limitations, and verification timestamps."
        action={
          <Button asChild>
            <Link to="/scanner">
              <ScanSearch className="h-4 w-4" />
              Run a Dependency Scan
            </Link>
          </Button>
        }
      />
    );
  }

  const results = activeReport.results || [];
  const safeIndex = Math.min(selectedIndex, Math.max(0, results.length - 1));
  const pkgResult = results[safeIndex];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight">
            Explainability & Rule Engine Audit
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Transparent evidence provenance for scan <code className="font-mono">{activeReport.scan_id}</code>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="uncertain">Engine: Evidence-Based & Rule-Based (metadata-rules-1)</Badge>
          <Button asChild variant="outline" size="sm">
            <Link to={`/results/${activeReport.scan_id}`}>
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Scan Results
            </Link>
          </Button>
        </div>
      </div>

      <Alert variant="info" title="Rule-Based Explanations Only — No Trained ML Model">
        All findings and heuristic contributions shown here are produced deterministically from
        public registry metadata, OSV advisories, and <code className="font-mono">metadata-rules-1</code>.
        Actual naming-model SHAP values, when stored, appear separately below. They explain a synthetic naming target, not security or maliciousness.
      </Alert>

      {/* Beginner-Friendly Evidence Priority Bar */}
      <div className="grid gap-3 md:grid-cols-3 text-xs">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-1">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-teal-400">
            Priority 1 · Live Fact
          </span>
          <p className="font-semibold text-[var(--text-primary)]">Registry & Exact OSV Lookup</p>
          <p className="text-[var(--text-secondary)]">
            Direct npm/PyPI existence and OSV advisory evidence always override heuristics.
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-1">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-violet-400">
            Priority 2 · Rules
          </span>
          <p className="font-semibold text-[var(--text-primary)]">Deterministic Policy Rules</p>
          <p className="text-[var(--text-secondary)]">
            Flags unresolved version ranges, corroborates 404 absences, and records timestamps.
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-1">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            Priority 3 · Auxiliary ML + SHAP
          </span>
          <p className="font-semibold text-[var(--text-primary)]">Lexical Feature Attribution</p>
          <p className="text-[var(--text-secondary)]">
            Explains which name tokens shifted the synthetic naming score; never guarantees safety or malware.
          </p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Triggered Rule Distribution Across Scan</CardTitle>
            <CardDescription>
              Exact rule IDs emitted by <code className="font-mono">backend/app/engine.py</code> across {results.length} dependency units.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-2">
              {ruleFrequency.map((r) => (
                <div
                  key={r.ruleId}
                  className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs"
                >
                  <span className="font-mono text-[var(--text-primary)]">{r.ruleId}</span>
                  <span className="font-mono font-semibold text-[var(--accent-primary)]">
                    {r.count}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="inline-flex items-center gap-2">
                <Lock className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                ML Validation Status
              </CardTitle>
              <NeutralPill>Separate Target</NeutralPill>
            </div>
            <CardDescription>
              Historical hallucination labels did not support that task; the Phase 6 naming model uses separately generated family-heldout examples.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-[var(--text-secondary)] space-y-2">
            <p>
              See the stored package assessment for the actual naming-model version and SHAP contributions, if present.
            </p>
            <p>
              <Link to="/research" className="font-medium text-[var(--accent-primary)] underline">
                Review the dataset audits and recorded research results.
              </Link>{' '}
              Registry facts, advisory matches and rule contributions remain separate.
            </p>
          </CardContent>
        </Card>
      </div>

      <MLAssessment assessment={pkgResult?.ml} />

      {pkgResult && (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle>Per-Package Evidence & Heuristic Breakdown</CardTitle>
              <CardDescription>
                Select any dependency unit from this scan to inspect why each finding was emitted.
              </CardDescription>
            </div>
            <div className="w-full sm:w-80">
              <NativeSelect
                aria-label="Select dependency to inspect explainability"
                value={safeIndex}
                onChange={(e) => setSelectedIndex(Number(e.target.value))}
              >
                {results.map((item, idx) => (
                  <option key={`${item.dependency.name}-${idx}`} value={idx}>
                    {item.dependency.ecosystem}: {item.dependency.name} ({item.dependency.requested || '*'})
                  </option>
                ))}
              </NativeSelect>
            </div>
          </CardHeader>

          <CardContent className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-3">
              {(pkgResult.findings || []).map((finding, fIdx) => (
                <div
                  key={`${finding.rule_id}-${fIdx}`}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <SeverityBadge severity={finding.severity} />
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {FINDING_TYPE_LABELS[finding.finding_type] || finding.finding_type}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      {finding.rule_id}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                    {finding.explanation}
                  </p>

                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs space-y-1.5">
                    <p className="text-[var(--text-secondary)]">
                      <strong className="text-[var(--text-primary)]">Limitation: </strong>
                      {finding.confidence_limitations}
                    </p>
                    <p className="text-[var(--text-secondary)]">
                      <strong className="text-[var(--text-primary)]">Recommended Action: </strong>
                      {finding.recommended_action}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    {(finding.evidence || []).map((ev, eIdx) => (
                      <div
                        key={eIdx}
                        className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[11px]"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-semibold text-[var(--text-primary)]">{ev.source}</span>
                          {ev.http_status && <NeutralPill>HTTP {ev.http_status}</NeutralPill>}
                          <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {formatUtcTimestamp(ev.verified_at)}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-[var(--text-muted)]">
                          <span>{ev.cached ? formatCacheAge(ev.cache_age_seconds) : 'Live'}</span>
                          {ev.response_sha256 && (
                            <span className="font-mono">{shortDigest(ev.response_sha256, 10)}</span>
                          )}
                          {isSafeHttpUrl(ev.source_url) && (
                            <a
                              href={ev.source_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
                            >
                              Source
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Heuristic Review Index
                  </h3>
                  <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                    {pkgResult.risk_score?.value === null || pkgResult.risk_score?.value === undefined
                      ? 'Unavailable (null)'
                      : `${pkgResult.risk_score.value} / ${pkgResult.risk_score.maximum}`}
                  </span>
                </div>

                <p className="flex items-start gap-2 text-xs text-[var(--text-secondary)]">
                  <Info className="h-4 w-4 text-[var(--accent-primary)] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{pkgResult.risk_score?.interpretation}</span>
                </p>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                    <p className="text-[11px] text-[var(--text-muted)]">Evidence Complete</p>
                    <p className="font-mono font-semibold">
                      {pkgResult.risk_score?.evidence_complete ? 'Yes' : 'No (missing inputs)'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                    <p className="text-[11px] text-[var(--text-muted)]">Review Threshold</p>
                    <p className="font-mono font-semibold">
                      {pkgResult.risk_score?.review_threshold ?? '—'} (
                      {pkgResult.risk_score?.review_recommended === null
                        ? 'Unavailable'
                        : pkgResult.risk_score?.review_recommended
                        ? 'Review Recommended'
                        : 'Below Threshold'}
                      )
                    </p>
                  </div>
                </div>

                <RuleContributionsChart contributions={pkgResult.risk_score?.contributions} />
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
