import { AlertTriangle, Clock, Cpu, Download, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { Badge, NeutralPill } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { ConceptTooltip } from '@/components/ui/Tooltip';
import {
  IncompleteAssessmentBanner,
  ScanOutcomeBreakdown,
} from '@/components/results/VersionGuidance';
import { deriveAggregateMetrics, deriveScanBreakdown, STRATEGY_META } from '@/utils/classification';
import { formatDurationMs, formatUtcTimestamp } from '@/utils/formatters';

export function ScanSummaryBento({ report, onDownloadJson, onDownloadCsv, downloadingFormat }) {
  if (!report) return null;
  const s = report.summary || {};
  const singleMetrics = deriveAggregateMetrics([report]);
  const breakdown = deriveScanBreakdown(report);
  const strategyMeta = STRATEGY_META[report.strategy] || { shortLabel: report.strategy };

  const totalPackages = s.total_dependencies ?? 0;
  const foundCount = s.registry?.exists ?? 0;
  const notFoundCount = s.registry?.not_found_public ?? 0;
  const vulnCount = s.vulnerable_dependencies ?? 0;
  const maliciousCount = s.reported_malicious_dependencies ?? 0;
  const reviewCount = singleMetrics.needsReviewPackages;

  const denom = Math.max(totalPackages, 1);
  const pctVuln = Math.min(100, Math.round((vulnCount / denom) * 100));
  const pctAbsent = Math.min(100, Math.round((notFoundCount / denom) * 100));
  const pctReview = Math.min(100, Math.round((reviewCount / denom) * 100));
  const pctClear = Math.max(0, 100 - pctVuln - pctAbsent - pctReview);

  const actionParts = [];
  if (maliciousCount > 0) actionParts.push(`${maliciousCount} reported malicious`);
  if (vulnCount > 0) actionParts.push(`${vulnCount} with confirmed security issues`);
  if (notFoundCount > 0) actionParts.push(`${notFoundCount} not found in public registries`);
  if (breakdown.unknownExactVersions > 0) {
    actionParts.push(
      `${breakdown.unknownExactVersions} with exact version unknown`
    );
  }
  if (reviewCount > breakdown.unknownExactVersions) {
    actionParts.push(`${reviewCount - breakdown.unknownExactVersions} needing general review`);
  }

  const summarySentence =
    actionParts.length > 0
      ? `Checked ${totalPackages} package${totalPackages === 1 ? '' : 's'}: ${actionParts.join(', ')}.`
      : `Checked ${totalPackages} package${totalPackages === 1 ? '' : 's'}: all found in public registries with no matched advisories.`;

  const cards = [
    {
      label: 'Packages Scanned',
      value: totalPackages,
      sub: `${s.total_declarations ?? 0} declarations checked`,
      accent: 'text-[var(--text-primary)]',
    },
    {
      label: 'Packages Found',
      value: foundCount,
      sub: 'Listed on npm or PyPI',
      accent: 'text-teal-400',
    },
    {
      label: 'Packages Not Found',
      value: notFoundCount,
      sub: `${s.versions?.not_found ?? 0} missing exact version`,
      accent: notFoundCount > 0 ? 'text-amber-400' : 'text-[var(--text-primary)]',
    },
    {
      label: 'Confirmed Security Issues',
      concept: 'confirmed_security_issues',
      value: vulnCount,
      sub: `${s.unique_advisories ?? 0} confirmed advisories`,
      accent: vulnCount > 0 ? 'text-rose-400' : 'text-[var(--text-primary)]',
    },
    {
      label: breakdown.unknownExactVersions > 0 && reviewCount === breakdown.unknownExactVersions
        ? 'Needs Review — Version Unknown'
        : 'Needs Review',
      concept: breakdown.unknownExactVersions > 0 ? 'needs_review_version_unknown' : undefined,
      value: reviewCount,
      sub: breakdown.unknownExactVersions > 0
        ? `${breakdown.unknownExactVersions} exact version unknown`
        : 'Unsupported sources or partial checks',
      accent: reviewCount > 0 ? 'text-violet-300' : 'text-[var(--text-primary)]',
    },
  ];

  return (
    <div className="space-y-4">
      <Card liquid beam>
        <CardContent className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                {maliciousCount > 0 || vulnCount > 0 ? (
                  <Badge tone="vuln">
                    <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                    Action Recommended
                  </Badge>
                ) : notFoundCount > 0 || reviewCount > 0 ? (
                  <Badge tone="uncertain">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    {breakdown.unknownExactVersions > 0 && notFoundCount === 0 && reviewCount === breakdown.unknownExactVersions
                      ? 'Needs Review — Version Unknown'
                      : 'Review Suggested'}
                  </Badge>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <Badge tone="exists">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      No Matched Advisories
                    </Badge>
                    <ConceptTooltip concept="no_matched_advisories" />
                  </span>
                )}
                <NeutralPill>{strategyMeta.shortLabel}</NeutralPill>
                <NeutralPill>{report.source_type}</NeutralPill>
                {report.ai_generated_origin && (
                  <Badge tone="uncertain">Marked AI-Generated</Badge>
                )}
              </div>

              <p className="font-display text-base sm:text-xl font-bold tracking-tight text-[var(--text-primary)]">
                {summarySentence}
              </p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {formatUtcTimestamp(report.scanned_at)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Cpu className="h-3 w-3" aria-hidden="true" />
                  {formatDurationMs(report.processing_duration_ms)}
                </span>
                <span>
                  Note: No matching advisory does not prove a package is 100% safe.
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={onDownloadJson}
                disabled={downloadingFormat !== null}
              >
                <Download className="h-3.5 w-3.5" />
                {downloadingFormat === 'json' ? 'Exporting...' : 'JSON'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={onDownloadCsv}
                disabled={downloadingFormat !== null}
              >
                <Download className="h-3.5 w-3.5" />
                {downloadingFormat === 'csv' ? 'Exporting...' : 'CSV'}
              </Button>
            </div>
          </div>

          {totalPackages > 0 && (
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
              {pctClear > 0 && <div style={{ width: `${pctClear}%` }} className="bg-teal-500" />}
              {pctReview > 0 && <div style={{ width: `${pctReview}%` }} className="bg-violet-500" />}
              {pctAbsent > 0 && <div style={{ width: `${pctAbsent}%` }} className="bg-amber-500" />}
              {pctVuln > 0 && <div style={{ width: `${pctVuln}%` }} className="bg-rose-500" />}
            </div>
          )}
        </CardContent>
      </Card>

      {(report.partial_failure || (report.warnings && report.warnings.length > 0)) && (
        <Alert
          variant={report.partial_failure ? 'warning' : 'info'}
          title={report.partial_failure ? 'Some Checks Could Not Complete' : 'Session & Scope Notice'}
        >
          <ul className="list-disc pl-4 space-y-0.5">
            {report.partial_failure && (
              <li>
                An upstream registry or advisory request timed out or failed. Completed findings are shown below; re-run the scan to retry incomplete items.
              </li>
            )}
            {(report.warnings || []).map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </Alert>
      )}

      <IncompleteAssessmentBanner breakdown={breakdown} />

      <ScanOutcomeBreakdown breakdown={breakdown} />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {cards.map((card) => (
          <SpotlightCard key={card.label} className="p-4 space-y-1">
            <div className="flex items-center justify-between gap-1">
              <p className="text-[11px] font-medium text-[var(--text-secondary)]">{card.label}</p>
              {card.concept && <ConceptTooltip concept={card.concept} />}
            </div>
            <p className={`font-display text-2xl sm:text-3xl font-extrabold tracking-tight font-mono tabular-nums ${card.accent}`}>
              {card.value}
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">{card.sub}</p>
          </SpotlightCard>
        ))}
      </div>
    </div>
  );
}
