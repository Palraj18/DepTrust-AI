import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ExternalLink, ScanSearch, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { Badge, NeutralPill } from '@/components/ui/Badge';
import { Alert, EmptyState } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ConceptTooltip } from '@/components/ui/Tooltip';
import {
  IncompleteAssessmentBanner,
  ScanOutcomeBreakdown,
  VersionExamplesCallout,
} from '@/components/results/VersionGuidance';
import { useScanSession } from '@/hooks/useScanSession';
import { deriveScanBreakdown } from '@/utils/classification';
import { formatSourceLinkLabel, formatUtcTimestamp, isSafeHttpUrl } from '@/utils/formatters';
import { UNKNOWN_VERSION_RECOMMENDED_ACTION } from '@/utils/terminology';
import { cn } from '@/utils/cn';

export function VulnerabilitiesPage() {
  const { activeReport } = useScanSession();
  const [search, setSearch] = useState('');
  const [ecoFilter, setEcoFilter] = useState('all');

  const { exactMatches, unresolvedPackages, incompletePackages } = useMemo(() => {
    if (!activeReport?.results) {
      return { exactMatches: [], unresolvedPackages: [], incompletePackages: [] };
    }
    const matches = [];
    const unresolved = [];
    const incomplete = [];

    for (const item of activeReport.results) {
      const dep = item.dependency;
      const vulns = item.vulnerabilities;
      if (vulns?.state === 'version_unresolved') {
        unresolved.push(item);
      } else if (vulns?.state === 'unknown' || vulns?.error) {
        incomplete.push(item);
      }
      for (const adv of vulns?.advisories || []) {
        matches.push({
          ecosystem: dep.ecosystem,
          packageName: dep.name,
          assessedVersion: vulns.assessed_version,
          scope: vulns.scope,
          advisory: adv,
        });
      }
    }
    return { exactMatches: matches, unresolvedPackages: unresolved, incompletePackages: incomplete };
  }, [activeReport]);

  if (!activeReport) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="No Active Scan for OSV Vulnerability Analysis"
        description="Run a dependency scan with Hybrid or Registry + OSV strategy to inspect exact-version OSV advisories, raw CVSS vectors, and fixed version boundaries."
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

  const filteredMatches = exactMatches.filter((m) => {
    if (ecoFilter !== 'all' && m.ecosystem !== ecoFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      m.packageName.toLowerCase().includes(q) ||
      m.advisory.advisory_id.toLowerCase().includes(q) ||
      (m.advisory.aliases || []).some((a) => a.toLowerCase().includes(q)) ||
      (m.advisory.summary || '').toLowerCase().includes(q)
    );
  });

  const affectedPackages = new Set(exactMatches.map((m) => `${m.ecosystem}:${m.packageName}`)).size;
  const breakdown = deriveScanBreakdown(activeReport);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight">
            OSV Vulnerability Analysis
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Exact-version OSV matches for scan <code className="font-mono">{activeReport.scan_id}</code>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <NeutralPill>Strategy: {activeReport.strategy}</NeutralPill>
          <Button asChild variant="outline" size="sm">
            <Link to={`/results/${activeReport.scan_id}`}>
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Scan Results
            </Link>
          </Button>
        </div>
      </div>

      {activeReport.strategy === 'registry_only' && (
        <Alert variant="warning" title="OSV Advisory Checks Disabled in registry_only Strategy">
          This scan used <code className="font-mono">registry_only</code>. Re-scan with{' '}
          <code className="font-mono">registry_osv</code> or <code className="font-mono">hybrid</code> to
          query <code className="font-mono">api.osv.dev</code>.
        </Alert>
      )}

      <IncompleteAssessmentBanner breakdown={breakdown} />

      <ScanOutcomeBreakdown breakdown={breakdown} />

      {unresolvedPackages.length > 0 && (
        <Alert
          variant="info"
          title={
            <span className="inline-flex flex-wrap items-center gap-1.5">
              <span>
                {unresolvedPackages.length} {unresolvedPackages.length === 1 ? 'Dependency Has Exact Version Unknown' : 'Dependencies Have Exact Versions Unknown'}
              </span>
              <ConceptTooltip concept="exact_version_unknown" />
            </span>
          }
        >
          <div className="space-y-2.5">
            <p>
              Exact-version OSV queries were skipped for{' '}
              <span className="font-mono font-semibold">
                {unresolvedPackages.map((u) => `${u.dependency.name} (${u.dependency.requested || 'No exact version specified'})`).join(', ')}
              </span>
              . {UNKNOWN_VERSION_RECOMMENDED_ACTION}
            </p>
            <VersionExamplesCallout compact />
          </div>
        </Alert>
      )}

      {incompletePackages.length > 0 && (
        <Alert variant="warning" title={`${incompletePackages.length} Dependency Unit(s) Had Incomplete OSV Coverage`}>
          Upstream OSV errors occurred for{' '}
          <span className="font-mono">
            {incompletePackages.map((u) => u.dependency.name).join(', ')}
          </span>
          . Any retained partial matches remain visible below.
        </Alert>
      )}

      {/* Compact Threat Summary Strip */}
      <div className="grid gap-3 sm:grid-cols-3">
        <SpotlightCard className="p-4 border-l-2 border-l-rose-500/80">
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] font-medium text-[var(--text-muted)]">Confirmed Security Issues</p>
            <ConceptTooltip concept="confirmed_security_issues" />
          </div>
          <p className="mt-1 font-display text-2xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
            {exactMatches.length}
          </p>
        </SpotlightCard>
        <SpotlightCard className="p-4 border-l-2 border-l-amber-500/75">
          <p className="text-[11px] font-medium text-[var(--text-muted)]">Affected Packages</p>
          <p className="mt-1 font-display text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
            {affectedPackages}
          </p>
        </SpotlightCard>
        <SpotlightCard className="p-4 border-l-2 border-l-violet-500/75">
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] font-medium text-[var(--text-muted)]">Exact Version Unknown / Incomplete</p>
            <ConceptTooltip concept="needs_review_version_unknown" />
          </div>
          <p className="mt-1 font-display text-2xl font-bold font-mono tabular-nums text-violet-600 dark:text-violet-300">
            {unresolvedPackages.length + incompletePackages.length}
          </p>
        </SpotlightCard>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search advisory ID, CVE alias, package name, or summary..."
              aria-label="Filter advisories"
              className="pl-9"
            />
          </div>
          <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 text-xs" role="group" aria-label="Ecosystem filter">
            {['all', 'npm', 'PyPI'].map((eco) => (
              <button
                key={eco}
                type="button"
                onClick={() => setEcoFilter(eco)}
                className={cn(
                  'rounded-lg px-2.5 py-1 font-medium transition-colors cursor-pointer',
                  ecoFilter === eco
                    ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                )}
              >
                {eco === 'all' ? 'All' : eco}
              </button>
            ))}
          </div>
        </div>
        <span className="font-mono text-xs text-[var(--text-muted)]">
          Showing {filteredMatches.length} of {exactMatches.length} exact-version advisory match(es)
        </span>
      </div>

      {filteredMatches.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No Matching Exact-Version Advisories"
          description={
            exactMatches.length === 0
              ? 'OSV returned no matching nonwithdrawn advisories for the assessed exact versions in this scan. Note that empty OSV coverage does not prove package safety.'
              : 'No advisories match your current search filter.'
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredMatches.map(({ ecosystem, packageName, assessedVersion, scope, advisory }, idx) => {
            const firstEv = advisory.evidence?.[0];
            return (
              <Card key={`${packageName}-${advisory.advisory_id}-${idx}`} className="border-l-2 border-l-rose-500/80">
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-base font-bold text-[var(--text-primary)]">
                        {advisory.advisory_id}
                      </span>
                      {advisory.reported_malicious ? (
                        <Badge tone="malicious">Reported Malicious</Badge>
                      ) : (
                        <Badge tone="vuln">Vulnerability</Badge>
                      )}
                      <NeutralPill className="font-mono">
                        {ecosystem}: {packageName}@{assessedVersion}
                      </NeutralPill>
                      <NeutralPill>scope: {scope}</NeutralPill>
                    </div>
                    {firstEv && (
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">
                        Verified {formatUtcTimestamp(firstEv.verified_at)}
                      </span>
                    )}
                  </div>
                  {advisory.aliases?.length > 0 && (
                    <CardDescription className="font-mono">
                      Aliases: {advisory.aliases.join(', ')}
                    </CardDescription>
                  )}
                </CardHeader>

                <CardContent className="space-y-3 text-xs">
                  <p className="text-sm text-[var(--text-primary)] leading-relaxed">{advisory.summary}</p>

                  {advisory.malicious_evidence && (
                    <Alert variant="error" title="Malicious Provenance">
                      {advisory.malicious_evidence}
                    </Alert>
                  )}

                  <div className="grid gap-3 md:grid-cols-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-3.5">
                    <div>
                      <p className="text-[11px] font-semibold text-[var(--text-muted)] uppercase">
                        Source Severity (Verbatim)
                      </p>
                      {Array.isArray(advisory.severity) && advisory.severity.length > 0 ? (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {advisory.severity.map((sev, sIdx) => (
                            <span
                              key={sIdx}
                              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 font-mono text-[11px]"
                            >
                              {typeof sev === 'object' && sev !== null
                                ? `${sev.type || 'CVSS'}: ${sev.score || 'n/a'}`
                                : String(sev)}
                            </span>
                          ))}
                        </div>
                      ) : typeof advisory.severity === 'string' && advisory.severity.trim() ? (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 font-mono text-[11px] uppercase">
                            {advisory.severity}
                          </span>
                        </div>
                      ) : (
                        <p className="mt-1 text-[var(--text-secondary)]">
                          No severity vector supplied by upstream source.
                        </p>
                      )}
                    </div>

                    <div>
                      <p className="text-[11px] font-semibold text-[var(--text-muted)] uppercase">
                        Fixed Boundaries (Source Supplied)
                      </p>
                      <p className="mt-1 font-mono text-[var(--text-primary)]">
                        {advisory.fixed_versions?.length
                          ? advisory.fixed_versions.join(', ')
                          : 'No fixed version boundary supplied by source'}
                      </p>
                      <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                        Note: Fixed boundaries are advisory evidence, not guaranteed drop-in compatible upgrades.
                      </p>
                    </div>
                  </div>

                  {advisory.references?.length > 0 && (
                    <details>
                      <summary className="cursor-pointer font-medium text-[var(--accent-primary)] hover:underline">
                        View {advisory.references.length} upstream reference link(s)
                      </summary>
                      <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                        {advisory.references.filter(isSafeHttpUrl).slice(0, 14).map((refUrl) => (
                          <li key={refUrl}>
                            <a
                              href={refUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--accent-primary)] hover:underline break-all"
                            >
                              {formatSourceLinkLabel(refUrl)}
                              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                            </a>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
