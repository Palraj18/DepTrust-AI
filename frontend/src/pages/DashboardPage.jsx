import { JobManagement } from '@/components/jobs/JobManagement';
import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  FileCode2,
  FlaskConical,
  HelpCircle,
  PackageCheck,
  PackagePlus,
  ScanSearch,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { Button } from '@/components/ui/Button';
import { Badge, NeutralPill } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { AnimatedNumber, StaggerGrid, StaggerItem } from '@/components/ui/MotionPrimitives';
import { useScanSession } from '@/hooks/useScanSession';
import { STRATEGY_META } from '@/utils/classification';
import { useDashboard } from '@/hooks/useAccountQueries';
import { useAuth } from '@/hooks/useAuth';
import { Alert } from '@/components/ui/Alert';
import { ConceptTooltip, InfoTooltip } from '@/components/ui/Tooltip';
import { formatDurationMs, formatRelativeTime } from '@/utils/formatters';

const LazyRiskDistributionChart = lazy(() =>
  import('@/components/charts/RiskDistributionChart').then((m) => ({ default: m.RiskDistributionChart }))
);
const LazyEcosystemDistributionChart = lazy(() =>
  import('@/components/charts/EcosystemDistributionChart').then((m) => ({
    default: m.EcosystemDistributionChart,
  }))
);

export function DashboardPage() {
  const { setActiveScanId } = useScanSession();
  const { user } = useAuth();
  const dashboard = useDashboard();
  const metrics = dashboard.data?.metrics;
  const scans = dashboard.data?.recent_scans || [];

  if (dashboard.isLoading && user) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading overview telemetry">
        <div className="grid gap-4 lg:grid-cols-12">
          <Skeleton className="h-64 lg:col-span-5" />
          <div className="lg:col-span-7 grid grid-cols-1 min-[380px]:grid-cols-2 gap-4">
            <Skeleton className="h-30" />
            <Skeleton className="h-30" />
            <Skeleton className="h-30" />
            <Skeleton className="h-30" />
          </div>
        </div>
        <div className="grid gap-5 lg:grid-cols-12">
          <Skeleton className="h-64 lg:col-span-7" />
          <Skeleton className="h-64 lg:col-span-5" />
        </div>
      </div>
    );
  }
  if (dashboard.isError) {
    return (
      <Alert variant="error" title="Overview unavailable" action={<Button onClick={() => dashboard.refetch()}>Retry</Button>}>
        {dashboard.error.message}
      </Alert>
    );
  }

  if (!metrics || metrics.totalScans === 0) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight">Overview</h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Check AI-generated package lists for missing names, security vulnerabilities, and warning signs.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/research">
              <FlaskConical className="h-3.5 w-3.5" />
              Research Observatory
            </Link>
          </Button>
        </div>

        {/* Architectural Onboarding Hero (No zero-filled placeholder metrics) */}
        <div className="grid gap-5 lg:grid-cols-12 bento-container">
          <SpotlightCard liquid beam className="lg:col-span-7 p-6 sm:p-9 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <Badge tone="uncertain">Ready for Your First Scan</Badge>
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight leading-[1.06]">
                Verify dependencies before you install them.
              </h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-xl">
                DepTrust AI checks real npm and PyPI directories alongside known security advisories.
                Your overview updates automatically as soon as you run your first scan—we never display
                placeholder numbers.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link to="/scanner">
                  Get Started — Run a Scan
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link to="/help">
                  <HelpCircle className="h-4 w-4" />
                  How It Works
                </Link>
              </Button>
            </div>
          </SpotlightCard>

          <div className="lg:col-span-5 grid gap-3">
            <Link to="/scanner?mode=manual" className="group block">
              <SpotlightCard className="p-4.5 flex items-center justify-between gap-3 group-hover:border-[var(--accent-primary)]/45">
                <div className="flex items-center gap-3.5">
                  <div className="rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-primary)]/25 p-2.5 text-[var(--accent-primary)]">
                    <PackagePlus className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">01 / Direct</span>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">Enter Package Names</p>
                    <p className="text-xs text-[var(--text-secondary)]">Quickly check one or more npm/PyPI packages</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] transition-colors" />
              </SpotlightCard>
            </Link>

            <Link to="/scanner?mode=package.json" className="group block">
              <SpotlightCard className="p-4.5 flex items-center justify-between gap-3 group-hover:border-[var(--accent-primary)]/45">
                <div className="flex items-center gap-3.5">
                  <div className="rounded-xl bg-emerald-500/12 border border-emerald-500/25 p-2.5 text-emerald-400">
                    <FileCode2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">02 / Editor</span>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">Paste Manifest Text</p>
                    <p className="text-xs text-[var(--text-secondary)]">Check package.json or requirements.txt</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] transition-colors" />
              </SpotlightCard>
            </Link>

            <Link to="/scanner?mode=upload" className="group block">
              <SpotlightCard className="p-4.5 flex items-center justify-between gap-3 group-hover:border-[var(--accent-primary)]/45">
                <div className="flex items-center gap-3.5">
                  <div className="rounded-xl bg-sky-500/12 border border-sky-500/25 p-2.5 text-sky-400">
                    <Upload className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">03 / Archive</span>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">Upload a Dependency File</p>
                    <p className="text-xs text-[var(--text-secondary)]">Drop manifests, source, or ZIP safely</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] transition-colors" />
              </SpotlightCard>
            </Link>
          </div>
        </div>

        <JobManagement />
      </div>
    );
  }

  const denom = Math.max(metrics.totalDependencies || 0, 1);
  const pctVuln = Math.min(100, Math.round((metrics.vulnerableDeps / denom) * 100));
  const pctAbsent = Math.min(100, Math.round((metrics.confirmedAbsent / denom) * 100));
  const pctReview = Math.min(100, Math.round((metrics.needsReviewPackages / denom) * 100));
  const pctClear = Math.max(0, 100 - pctVuln - pctAbsent - pctReview);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight">Overview</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Security command summary across {metrics.totalScans} saved scan{metrics.totalScans > 1 ? 's' : ''} in your account.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/history">Scan History</Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/scanner">
              <ScanSearch className="h-4 w-4" />
              Start New Scan
            </Link>
          </Button>
        </div>
      </div>

      {/* Asymmetric Command Telemetry Bento */}
      <StaggerGrid className="grid gap-4 lg:grid-cols-12 bento-container">
        <StaggerItem className="lg:col-span-5">
          <SpotlightCard liquid beam className="ambient-studio-glow h-full p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
                  Account Total Telemetry
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-400" aria-hidden="true" />
                  Static Evidence
                </span>
              </div>
              <p className="font-display text-fluid-kpi font-extrabold tracking-tight tabular-nums">
                <AnimatedNumber value={metrics.totalDependencies} />
              </p>
              <p className="text-sm font-semibold text-[var(--text-primary)]">Packages Scanned</p>
              <p className="text-xs text-[var(--text-secondary)]">
                From {metrics.totalDeclarations} total declarations across npm and PyPI.
              </p>
            </div>

            {/* Proportional Posture Bar */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between font-mono text-[10px] text-[var(--text-muted)]">
                <span>Aggregate Verification Posture</span>
                <span>{pctClear}% No Matched Advisories</span>
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
                {pctClear > 0 && (
                  <div style={{ width: `${pctClear}%` }} className="bg-teal-500 transition-all duration-500" title={`No Matched Advisories: ${pctClear}%`} />
                )}
                {pctReview > 0 && (
                  <div style={{ width: `${pctReview}%` }} className="bg-violet-500 transition-all duration-500" title={`Needs Review: ${pctReview}%`} />
                )}
                {pctAbsent > 0 && (
                  <div style={{ width: `${pctAbsent}%` }} className="bg-amber-500 transition-all duration-500" title={`Not Found: ${pctAbsent}%`} />
                )}
                {pctVuln > 0 && (
                  <div style={{ width: `${pctVuln}%` }} className="bg-rose-500 transition-all duration-500" title={`Confirmed Security Issues: ${pctVuln}%`} />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-teal-500" aria-hidden="true" />No Matched {pctClear}%</span>
                <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-violet-500" aria-hidden="true" />Review {pctReview}%</span>
                <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />Absent {pctAbsent}%</span>
                <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-rose-500" aria-hidden="true" />Issues {pctVuln}%</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border-subtle)]">
              {metrics.vulnerableDeps > 0 && (
                <Badge tone="vuln">{metrics.vulnerableDeps} confirmed security issues</Badge>
              )}
              {metrics.unknownExactVersions > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Badge tone="uncertain">
                    {metrics.unknownExactVersions} exact version{metrics.unknownExactVersions === 1 ? '' : 's'} unknown
                  </Badge>
                  <ConceptTooltip concept="exact_version_unknown" />
                </span>
              )}
              {metrics.confirmedAbsent > 0 && (
                <Badge tone="absent">{metrics.confirmedAbsent} not found</Badge>
              )}
              {metrics.needsReviewPackages > metrics.unknownExactVersions && (
                <Badge tone="uncertain">
                  {metrics.needsReviewPackages - metrics.unknownExactVersions} needing general review
                </Badge>
              )}
              {metrics.vulnerableDeps === 0 && metrics.confirmedAbsent === 0 && metrics.needsReviewPackages === 0 && (
                <span className="inline-flex items-center gap-1">
                  <Badge tone="exists">All scanned units listed with no matched advisories</Badge>
                  <ConceptTooltip concept="no_matched_advisories" />
                </span>
              )}
            </div>
          </SpotlightCard>
        </StaggerItem>

        <div className="lg:col-span-7 grid grid-cols-1 min-[380px]:grid-cols-2 gap-4">
          <StaggerItem>
            <SpotlightCard className="h-full p-5 space-y-2 border-l-2 border-l-teal-500/70">
              <div className="flex items-center justify-between">
                <InfoTooltip label="Public registry listing verified on npm or PyPI. Registry listing alone never proves a package is safe.">
                  <span className="text-xs font-medium text-[var(--text-secondary)] underline decoration-dotted underline-offset-2 cursor-help">
                    Packages Found
                  </span>
                </InfoTooltip>
                <PackageCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              </div>
              <p className="font-display text-3xl font-bold font-mono tabular-nums text-teal-700 dark:text-teal-300">
                <AnimatedNumber value={metrics.registryExists} />
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Listed on public npm/PyPI (existence ≠ safety)
              </p>
            </SpotlightCard>
          </StaggerItem>

          <StaggerItem>
            <SpotlightCard className="h-full p-5 space-y-2 border-l-2 border-l-amber-500/75">
              <div className="flex items-center justify-between">
                <InfoTooltip label="Corroborated 404 lookup: not found on public npm/PyPI. Possible typo, private package, or AI-invented name.">
                  <span className="text-xs font-medium text-[var(--text-secondary)] underline decoration-dotted underline-offset-2 cursor-help">
                    Packages Not Found
                  </span>
                </InfoTooltip>
                <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              </div>
              <p className="font-display text-3xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
                <AnimatedNumber value={metrics.confirmedAbsent} />
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Not found in the selected public directory
              </p>
            </SpotlightCard>
          </StaggerItem>

          <StaggerItem>
            <SpotlightCard className="h-full p-5 space-y-2 border-l-2 border-l-rose-500/80">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Confirmed Security Issues
                  </span>
                  <ConceptTooltip concept="confirmed_security_issues" />
                </span>
                <ShieldAlert className="h-4 w-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
              </div>
              <p className="font-display text-3xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
                <AnimatedNumber value={metrics.vulnerableDeps} />
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {metrics.uniqueAdvisoriesCount} confirmed security advisories
              </p>
            </SpotlightCard>
          </StaggerItem>

          <StaggerItem>
            <SpotlightCard className="h-full p-5 space-y-2 border-l-2 border-l-violet-500/75">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Packages Needing Review
                  </span>
                  <ConceptTooltip concept="needs_review_version_unknown" />
                </span>
                <HelpCircle className="h-4 w-4 text-violet-600 dark:text-violet-400" aria-hidden="true" />
              </div>
              <p className="font-display text-3xl font-bold font-mono tabular-nums text-violet-600 dark:text-violet-300">
                <AnimatedNumber value={metrics.needsReviewPackages} />
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Unknown exact versions, unsupported sources, or incomplete checks
              </p>
            </SpotlightCard>
          </StaggerItem>
        </div>
      </StaggerGrid>

      <div className="grid gap-4 sm:grid-cols-3">
        <SpotlightCard className="p-4 sm:p-5 flex items-center justify-between">
          <span className="text-xs font-medium text-[var(--text-secondary)]">Total scans</span>
          <span className="font-mono text-2xl font-bold tabular-nums">{metrics.totalScans}</span>
        </SpotlightCard>
        <SpotlightCard className="p-4 sm:p-5 flex items-center justify-between">
          <span className="text-xs font-medium text-[var(--text-secondary)]">Reported malicious packages</span>
          <span className="font-mono text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
            {metrics.reportedMaliciousDeps ?? 0}
          </span>
        </SpotlightCard>
        <SpotlightCard className="p-4 sm:p-5 flex items-center justify-between">
          <span className="text-xs font-medium text-[var(--text-secondary)]">Warning / uncertain findings</span>
          <span className="font-mono text-2xl font-bold tabular-nums text-violet-600 dark:text-violet-300">
            {metrics.suspiciousFindings ?? 0} / {metrics.uncertainFindings ?? 0}
          </span>
        </SpotlightCard>
      </div>

      {/* Charts */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Package Status Breakdown</CardTitle>
            <CardDescription>
              Primary finding category across your saved scans.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<Skeleton className="h-52" />}>
              <LazyRiskDistributionChart data={metrics.categoryDistribution} />
            </Suspense>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Package Sources</CardTitle>
            <CardDescription>npm vs. PyPI breakdown across your scans.</CardDescription>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<Skeleton className="h-52" />}>
              <LazyEcosystemDistributionChart ecosystemCounts={metrics.ecosystemCounts} />
            </Suspense>
          </CardContent>
        </Card>
      </div>

      {/* Chronological Recent Scans Timeline */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent Scans</CardTitle>
            <CardDescription>Saved reports with their original verification times.</CardDescription>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/history">View History</Link>
          </Button>
        </CardHeader>
        <CardContent>
          <div className="relative pl-5 space-y-4 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-[var(--border-strong)]">
            {scans.slice(0, 5).map((scan) => (
              <div
                key={scan.scan_id}
                className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/45 p-3.5 sm:p-4"
              >
                <span
                  aria-hidden="true"
                  className="absolute -left-[22px] top-5 h-2.5 w-2.5 rounded-full border-2 border-[var(--accent-primary)] bg-[var(--bg-canvas)]"
                />
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {scan.scan_name && (
                      <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {scan.scan_name}
                      </span>
                    )}
                    <span className="font-mono text-xs font-semibold text-[var(--text-secondary)]">
                      #{scan.scan_id.slice(0, 8)}
                    </span>
                    <NeutralPill>{scan.source_type}</NeutralPill>
                    <NeutralPill>
                      {STRATEGY_META[scan.strategy]?.shortLabel || scan.strategy}
                    </NeutralPill>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {formatRelativeTime(scan.scanned_at)}
                    </span>
                    <span>{scan.summary?.total_dependencies ?? 0} packages</span>
                    <span>{scan.summary?.vulnerable_dependencies ?? 0} vulnerable</span>
                    <span>{formatDurationMs(scan.processing_duration_ms)}</span>
                  </div>
                </div>

                <Button asChild variant="outline" size="sm" className="shrink-0">
                  <Link
                    to={`/results/${scan.scan_id}`}
                    onClick={() => setActiveScanId(scan.scan_id)}
                  >
                    Open Report
                  </Link>
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <JobManagement />
    </div>
  );
}
