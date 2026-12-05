import { lazy, Suspense } from 'react';
import { MLAssessment } from './MLAssessment';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  Info,
  ShieldAlert,
} from 'lucide-react';
import { DrawerContent } from '@/components/ui/Dialog';
import { Badge, NeutralPill } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { Skeleton } from '@/components/ui/Skeleton';
import { ConceptTooltip } from '@/components/ui/Tooltip';
import { VersionExamplesCallout } from '@/components/results/VersionGuidance';
import {
  AdvisoryBadge,
  PrimaryCategoryBadge,
  RegistryBadge,
  SeverityBadge,
  VersionBadge,
} from '@/components/results/StatusBadges';
import {
  collectFixedVersions,
  FINDING_TYPE_LABELS,
  getPlainSummaryForPackage,
  sortFindingsBySeverity,
} from '@/utils/classification';
import {
  formatCacheAge,
  formatSourceLinkLabel,
  formatUtcTimestamp,
  isSafeHttpUrl,
  shortDigest,
} from '@/utils/formatters';

const LazyRuleContributionsChart = lazy(() =>
  import('@/components/charts/RuleContributionsChart').then((m) => ({
    default: m.RuleContributionsChart,
  }))
);

function VerificationPipeline({ dependency, registry, vulnerabilities, pkgResult }) {
  const steps = [
    {
      label: '1. Declaration',
      value: `${dependency.ecosystem} • ${dependency.requested || 'no version'}`,
      tone: dependency.reference_kind === 'invalid' || dependency.reference_kind === 'unsupported' ? 'unsupported' : 'exists',
    },
    {
      label: '2. Registry',
      value: registry?.state === 'exists' ? 'Found' : registry?.state === 'not_found_public' ? 'Not Found' : 'Unverified',
      tone: registry?.state === 'exists' ? 'exists' : registry?.state === 'not_found_public' ? 'absent' : 'uncertain',
    },
    {
      label: '3. Version',
      value:
        registry?.version_state === 'exists'
          ? `Exact ${dependency.exact_version}`
          : registry?.version_state === 'not_found'
          ? 'Version Not Found'
          : 'Exact version unknown',
      tone:
        registry?.version_state === 'exists'
          ? 'exists'
          : registry?.version_state === 'not_found'
          ? 'absent'
          : 'uncertain',
    },
    {
      label: '4. Advisories',
      value:
        vulnerabilities?.state === 'matched'
          ? `${vulnerabilities.advisories?.length || 0} Confirmed`
          : vulnerabilities?.state === 'no_known_advisories'
          ? 'No Matched Advisories'
          : vulnerabilities?.state === 'version_unresolved'
          ? 'Skipped (Version Unknown)'
          : 'Skipped / Incomplete',
      tone:
        vulnerabilities?.state === 'matched'
          ? 'vuln'
          : vulnerabilities?.state === 'no_known_advisories'
          ? 'exists'
          : 'uncertain',
    },
    {
      label: '5. Assessment',
      value: pkgResult ? getPlainSummaryForPackage(pkgResult).headline.split('.')[0] : 'Complete',
      tone: vulnerabilities?.state === 'matched' ? 'vuln' : registry?.state === 'not_found_public' ? 'absent' : 'uncertain',
    },
  ];

  return (
    <div className="grid gap-2 sm:grid-cols-5">
      {steps.map((step, idx) => (
        <div
          key={step.label}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-2.5 space-y-1"
        >
          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <span>{step.label}</span>
            {idx < 4 && <ArrowRight className="h-3 w-3 hidden sm:inline" aria-hidden="true" />}
          </div>
          <p className="text-[11px] font-medium text-[var(--text-primary)] leading-snug">{step.value}</p>
        </div>
      ))}
    </div>
  );
}

export function PackageDetailDrawer({ pkgResult, open, onOpenChange }) {
  if (!pkgResult) return null;

  const { dependency, registry, vulnerabilities, findings = [], risk_score, partial_failure } = pkgResult;
  const meta = registry?.metadata || {};
  const plainSummary = getPlainSummaryForPackage(pkgResult);
  const fixedVersions = collectFixedVersions(pkgResult);
  const sortedFindings = sortFindingsBySeverity(findings);
  const advisories = vulnerabilities?.advisories || [];
  const scoreValue = risk_score?.value;

  return (
    <DrawerContent
      open={open}
      onOpenChange={onOpenChange}
      title={`${dependency.ecosystem}: ${dependency.name}`}
      description={`Requested: ${dependency.requested || 'No exact version specified'} • Checked exact version: ${dependency.exact_version || 'Exact version unknown'}`}
    >
      <div className="space-y-6">
        {/* 1. WHAT WAS FOUND */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <PrimaryCategoryBadge pkgResult={pkgResult} />
            <RegistryBadge state={registry?.state} />
            <VersionBadge state={registry?.version_state} />
            <AdvisoryBadge state={vulnerabilities?.state} count={advisories.length} />
            {plainSummary.isVersionUnknown && <ConceptTooltip concept="exact_version_unknown" />}
            {vulnerabilities?.state === 'no_known_advisories' && (
              <ConceptTooltip concept="no_matched_advisories" />
            )}
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/70 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                1. What Was Found
              </p>
              {plainSummary.isVersionUnknown && (
                <ConceptTooltip concept="why_exact_version_required" />
              )}
            </div>
            <p className="text-sm font-semibold text-[var(--text-primary)]">{plainSummary.headline}</p>
            {partial_failure && (
              <p className="text-xs text-amber-600 dark:text-amber-300">
                Note: Some registry or advisory checks were incomplete during this scan.
              </p>
            )}
          </div>
        </section>

        <MLAssessment assessment={pkgResult.ml} />

        {/* 2. WHY IT MATTERS */}
        <section className="space-y-2.5">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            2. Why It Matters
          </h4>
          <div className="space-y-2">
            {advisories.length > 0 ? (
              advisories.map((adv) => (
                <div
                  key={adv.advisory_id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {adv.reported_malicious ? (
                        <Badge tone="malicious">
                          <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                          Reported Malicious
                        </Badge>
                      ) : (
                        <Badge tone="vuln">Known Vulnerability</Badge>
                      )}
                      <span className="font-mono font-semibold text-[var(--text-primary)]">
                        {adv.advisory_id}
                      </span>
                    </div>
                    {adv.aliases?.length > 0 && (
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">
                        {adv.aliases.join(', ')}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[var(--text-primary)] leading-relaxed">{adv.summary}</p>
                  {adv.fixed_versions?.length > 0 && (
                    <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                      Fixed version boundaries reported by source: <code className="font-mono">{adv.fixed_versions.join(', ')}</code>
                    </p>
                  )}
                </div>
              ))
            ) : (
              sortedFindings
                .filter((f) => f.severity !== 'info')
                .map((f, idx) => (
                  <div
                    key={`${f.rule_id}-${idx}`}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <SeverityBadge severity={f.severity} />
                      <span className="font-semibold text-[var(--text-primary)]">
                        {FINDING_TYPE_LABELS[f.finding_type] || f.finding_type}
                      </span>
                    </div>
                    <p className="text-[var(--text-secondary)] leading-relaxed">{f.explanation}</p>
                  </div>
                ))
            )}

            {advisories.length === 0 && sortedFindings.every((f) => f.severity === 'info') && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-xs text-[var(--text-secondary)] flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  This package was verified in the public registry and had no matching OSV advisories at verification time. Remember that absence of known advisories never guarantees a package is free of unknown issues.
                </span>
              </div>
            )}
          </div>
        </section>

        {/* 3. WHAT YOU SHOULD DO */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              3. What You Should Do Next
            </h4>
            {plainSummary.isVersionUnknown && (
              <ConceptTooltip concept="needs_review_version_unknown" />
            )}
          </div>
          <Alert
            variant={advisories.length > 0 || registry?.state === 'not_found_public' ? 'warning' : 'info'}
            title={plainSummary.nextStep}
          >
            {fixedVersions.length > 0 ? (
              <span>
                Compare the reported fixed versions (<code className="font-mono">{fixedVersions.join(', ')}</code>)
                against your project requirements before upgrading; fixed boundaries are advisory evidence, not guaranteed drop-in compatibility.
              </span>
            ) : plainSummary.isVersionUnknown ? (
              <span>
                Add an exact pin or upload a supported lockfile (such as <code className="font-mono">package-lock.json</code>, <code className="font-mono">pnpm-lock.yaml</code>, <code className="font-mono">Pipfile.lock</code>, or <code className="font-mono">poetry.lock</code>) so DepTrust AI can check the installed release against known advisories.
              </span>
            ) : (
              <span>
                {sortedFindings[0]?.recommended_action || 'Verify the package name, version pin, and publisher on the official registry.'}
              </span>
            )}
          </Alert>
          {plainSummary.isVersionUnknown && <VersionExamplesCallout compact />}
        </section>

        {/* 4. SUPPORTING EVIDENCE PIPELINE */}
        <section className="space-y-2.5">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            4. Supporting Evidence Pipeline
          </h4>
          <VerificationPipeline
            dependency={dependency}
            registry={registry}
            vulnerabilities={vulnerabilities}
            pkgResult={pkgResult}
          />

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-xs space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">Latest Listed Version</p>
                <p className="font-mono font-medium text-[var(--text-primary)]">{meta.latest_version || 'Unavailable'}</p>
              </div>
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">Published Releases</p>
                <p className="font-mono font-medium text-[var(--text-primary)]">
                  {typeof meta.version_count === 'number' ? meta.version_count : 'Unavailable'}
                  {meta.versions_truncated ? ' (capped)' : ''}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">First Observed Release</p>
                <p className="font-mono font-medium text-[var(--text-primary)]">
                  {meta.first_release_at ? formatUtcTimestamp(meta.first_release_at).slice(0, 10) : 'Unavailable'}
                </p>
              </div>
            </div>

            {meta.description && (
              <p className="text-[var(--text-secondary)] border-t border-[var(--border-subtle)] pt-2">
                {meta.description}
              </p>
            )}

            {/* Readable Source Links */}
            <div className="flex flex-wrap gap-2 pt-1">
              {(registry?.evidence || []).map((ev, idx) =>
                isSafeHttpUrl(ev.source_url) ? (
                  <a
                    key={`reg-${idx}`}
                    href={ev.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
                  >
                    {formatSourceLinkLabel(ev.source_url)}
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ) : null
              )}
              {advisories.slice(0, 4).map((adv) =>
                adv.evidence?.[0]?.source_url && isSafeHttpUrl(adv.evidence[0].source_url) ? (
                  <a
                    key={adv.advisory_id}
                    href={adv.evidence[0].source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
                  >
                    {formatSourceLinkLabel(adv.evidence[0].source_url)}
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ) : null
              )}
            </div>
          </div>
        </section>

        {/* 5. ADVANCED TECHNICAL INFORMATION (Collapsible) */}
        <details className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40">
          <summary className="flex cursor-pointer items-center justify-between px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            <span>5. Advanced Technical Information (Metadata Score, Digests & Raw Findings)</span>
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          </summary>

          <div className="border-t border-[var(--border-subtle)] p-4 space-y-5 text-xs">
            {/* Metadata Suspicion Score (Explained accurately, tucked out of main summary) */}
            {risk_score && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">
                    Metadata Suspicion Score ({risk_score.rules_version})
                  </span>
                  <span className="font-mono font-semibold text-[var(--text-primary)]">
                    {scoreValue === null || scoreValue === undefined
                      ? 'Unavailable (missing metadata)'
                      : `${scoreValue} / ${risk_score.maximum} (review threshold ${risk_score.review_threshold})`}
                  </span>
                </div>
                <p className="flex items-start gap-2 text-[var(--text-secondary)]">
                  <Info className="h-4 w-4 text-[var(--accent-primary)] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Measures package age, release count, and lookalike-name signals only—not overall vulnerability severity. A score of 0 does not mean the package is safe.
                  </span>
                </p>
                <Suspense fallback={<Skeleton className="h-44" />}>
                  <LazyRuleContributionsChart contributions={risk_score.contributions} />
                </Suspense>
              </div>
            )}

            {/* Declarations */}
            <div className="space-y-1.5">
              <p className="font-semibold text-[var(--text-primary)]">
                Parsed Declarations ({dependency.contexts?.length || 0})
              </p>
              {(dependency.contexts || []).map((ctx, idx) => (
                <div
                  key={`${ctx.source}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-[11px]"
                >
                  <span>
                    {ctx.source}
                    {ctx.line ? `:${ctx.line}` : ''} — {ctx.declared_name} ({ctx.requested || '*'})
                  </span>
                  <div className="flex gap-1">
                    {ctx.extras?.map((ex) => (
                      <NeutralPill key={ex}>extra:{ex}</NeutralPill>
                    ))}
                    {ctx.marker && <NeutralPill>marker:{ctx.marker}</NeutralPill>}
                  </div>
                </div>
              ))}
            </div>

            {/* All Raw Findings + SHA-256 Evidence */}
            <div className="space-y-2">
              <p className="font-semibold text-[var(--text-primary)]">
                All Rule Engine Findings ({sortedFindings.length})
              </p>
              {sortedFindings.map((f, idx) => (
                <div
                  key={`${f.rule_id}-${idx}`}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <SeverityBadge severity={f.severity} />
                      <span className="font-semibold">{FINDING_TYPE_LABELS[f.finding_type] || f.finding_type}</span>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">{f.rule_id}</span>
                  </div>
                  <p className="text-[var(--text-secondary)]">{f.explanation}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">Limitation: {f.confidence_limitations}</p>
                  {(f.evidence || []).map((ev, eIdx) => (
                    <div key={eIdx} className="flex flex-wrap gap-3 text-[11px] text-[var(--text-muted)] font-mono">
                      <span>{ev.source}</span>
                      {ev.http_status && <span>HTTP {ev.http_status}</span>}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {formatUtcTimestamp(ev.verified_at)}
                      </span>
                      <span>{ev.cached ? formatCacheAge(ev.cache_age_seconds) : 'Live'}</span>
                      {ev.response_sha256 && <span>SHA-256 {shortDigest(ev.response_sha256, 14)}</span>}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </details>
      </div>
    </DrawerContent>
  );
}
