import { HelpCircle, Info } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { ConceptTooltip } from '@/components/ui/Tooltip';
import { cn } from '@/utils/cn';
import {
  formatIncompleteAssessmentMessage,
  VERSION_RANGE_LIMITATION_NOTE,
  VERSION_SPEC_EXAMPLES,
} from '@/utils/terminology';

const KIND_STYLES = {
  unknown: 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300',
  range: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  exact: 'border-teal-500/35 bg-teal-500/10 text-teal-700 dark:text-teal-300',
};

export function VersionExamplesCallout({ compact = false, className }) {
  return (
    <div
      className={cn(
        'rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/65 p-3.5 text-xs space-y-2.5',
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5">
          <HelpCircle className="h-3.5 w-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
          Exact Versions vs Version Ranges
        </p>
        <ConceptTooltip
          concept="why_exact_version_required"
          ariaLabel="Why is an exact version required?"
          className="px-1.5 py-0.5 text-[11px] font-medium text-[var(--accent-primary)]"
        >
          <span className="inline-flex items-center gap-1">
            Why is an exact version required?
            <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
          </span>
        </ConceptTooltip>
      </div>

      <p className="text-[var(--text-secondary)] leading-relaxed">
        {VERSION_RANGE_LIMITATION_NOTE}
      </p>

      <ul
        className={cn(
          'grid gap-1.5',
          compact ? 'sm:grid-cols-1' : 'sm:grid-cols-2'
        )}
      >
        {VERSION_SPEC_EXAMPLES.map((item) => (
          <li
            key={item.spec}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5"
          >
            <code className="font-mono text-[11px] font-semibold text-[var(--text-primary)]">
              {item.spec}
            </code>
            <span
              className={cn(
                'rounded-full border px-2 py-0.5 text-[10.5px] font-medium shrink-0',
                KIND_STYLES[item.kind]
              )}
            >
              {item.meaning}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const DISTINCTION_TONES = {
  vuln: 'border-rose-500/35 bg-rose-500/8 text-rose-700 dark:text-rose-300',
  uncertain: 'border-violet-500/35 bg-violet-500/8 text-violet-700 dark:text-violet-300',
  exists: 'border-teal-500/35 bg-teal-500/8 text-teal-700 dark:text-teal-300',
  warning: 'border-amber-500/35 bg-amber-500/8 text-amber-700 dark:text-amber-300',
  info: 'border-cyan-500/35 bg-cyan-500/8 text-cyan-700 dark:text-cyan-300',
};

export function ScanOutcomeBreakdown({ breakdown, className }) {
  if (!breakdown) return null;

  const items = [
    {
      key: 'confirmed',
      label: 'Confirmed Security Issues',
      count: breakdown.confirmedSecurityIssues,
      tone: 'vuln',
      concept: 'confirmed_security_issues',
    },
    {
      key: 'unknown_version',
      label: 'Unknown Exact Versions',
      count: breakdown.unknownExactVersions,
      tone: 'uncertain',
      concept: 'exact_version_unknown',
    },
    {
      key: 'no_matched',
      label: 'No Matched Advisories',
      count: breakdown.noMatchedAdvisories,
      tone: 'exists',
      concept: 'no_matched_advisories',
    },
    {
      key: 'failures',
      label: 'Verification Failures',
      count: breakdown.verificationFailures,
      tone: 'warning',
      tooltipLabel: 'Registry or advisory lookups failed or timed out before completing.',
    },
    {
      key: 'missing',
      label: 'Missing Packages',
      count: breakdown.missingPackages,
      tone: 'warning',
      tooltipLabel: 'Package name or exact version was not found in the selected public registry.',
    },
    {
      key: 'ml',
      label: 'Experimental ML Assessments',
      count: breakdown.experimentalMlAssessments,
      tone: 'info',
      tooltipLabel:
        'Experimental character/naming-pattern model outputs stored for review. Never proves malware or safety on its own.',
    },
  ];

  return (
    <div
      className={cn(
        'grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 gap-2',
        className
      )}
      aria-label="Verification outcome distinctions"
    >
      {items.map((item) => (
        <div
          key={item.key}
          className={cn(
            'flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs',
            DISTINCTION_TONES[item.tone]
          )}
        >
          <span className="inline-flex items-center gap-1 font-medium min-w-0">
            <span className="truncate">{item.label}</span>
            {item.concept ? (
              <ConceptTooltip concept={item.concept} />
            ) : (
              <ConceptTooltip title={item.label} label={item.tooltipLabel} tone="info" />
            )}
          </span>
          <span className="font-mono font-bold tabular-nums shrink-0">{item.count}</span>
        </div>
      ))}
    </div>
  );
}

export function IncompleteAssessmentBanner({ breakdown, className }) {
  if (!breakdown) return null;
  const { unknownExactVersions = 0, verificationFailures = 0, confirmedSecurityIssues = 0 } = breakdown;
  if (unknownExactVersions === 0 && verificationFailures === 0) return null;

  const message = formatIncompleteAssessmentMessage(unknownExactVersions, verificationFailures);
  const emphasis =
    confirmedSecurityIssues === 0 && unknownExactVersions > 0
      ? 'Zero confirmed security issues means no exact-version advisories matched what could be checked — unpinned or unverified dependencies were skipped.'
      : null;

  return (
    <Alert
      variant={verificationFailures > 0 && unknownExactVersions === 0 ? 'warning' : 'info'}
      className={className}
      title={
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <span>Incomplete Vulnerability Assessment</span>
          <ConceptTooltip concept="why_exact_version_required" />
        </span>
      }
    >
      <div className="space-y-1">
        <p>{message}</p>
        {emphasis && <p className="text-[var(--text-secondary)]">{emphasis}</p>}
      </div>
    </Alert>
  );
}
