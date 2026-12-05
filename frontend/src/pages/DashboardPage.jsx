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
import { StaggerGrid, StaggerItem } from '@/components/ui/MotionPrimitives';
import { useScanSession } from '@/hooks/useScanSession';
import { STRATEGY_META } from '@/utils/classification';
import { useDashboard } from '@/hooks/useAccountQueries';
import { useAuth } from '@/hooks/useAuth';
import { Alert } from '@/components/ui/Alert';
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

  if (dashboard.isLoading && user) return <Skeleton className="h-80" />;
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
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Overview</h1>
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

        {/* Bento Welcome Empty State (No empty zero-filled KPI cards) */}
        <div className="grid gap-5 lg:grid-cols-12">
          <SpotlightCard liquid className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <Badge tone="uncertain">Ready for Your First Scan</Badge>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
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
              <SpotlightCard className="p-4 flex items-center justify-between gap-3 group-hover:border-cyan-500/45">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-cyan-500/12 border border-cyan-500/20 p-2.5 text-cyan-800 dark:text-cyan-400">
                    <PackagePlus className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">Enter Package Names</p>
                    <p className="text-xs text-[var(--text-secondary)]">Quickly check one or more npm/PyPI packages</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-[var(--text-muted)] group-hover:text-cyan-500 transition-colors" />
              </SpotlightCard>
            </Link>

            <Link to="/scanner?mode=package.json" className="group block">
              <SpotlightCard className="p-4 flex items-center justify-between gap-3 group-hover:border-cyan-500/45">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-emerald-500/12 border border-emerald-500/20 p-2.5 text-emerald-600 dark:text-emerald-400">
                    <FileCode2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">Paste Manifest Text</p>
                    <p className="text-xs text-[var(--text-secondary)]">Check package.json or requirements.txt</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-[var(--text-muted)] group-hover:text-cyan-500 transition-colors" />
              </SpotlightCard>
            </Link>

            <Link to="/scanner?mode=upload" className="group block">
              <SpotlightCard className="p-4 flex items-center justify-between gap-3 group-hover:border-cyan-500/45">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-indigo-500/12 border border-indigo-500/20 p-2.5 text-indigo-600 dark:text-indigo-400">
                    <Upload className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">Upload a Dependency File</p>
                    <p className="text-xs text-[var(--text-secondary)]">Drop manifests, source, or ZIP safely</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-[var(--text-muted)] group-hover:text-cyan-500 transition-colors" />
              </SpotlightCard>
            </Link>
          </div>
        </div>

        <JobManagement />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Overview</h1>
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

      {/* Asymmetric Bento Command Grid */}
      <StaggerGrid className="grid gap-4 lg:grid-cols-12">
        <StaggerItem className="lg:col-span-5">
          <SpotlightCard liquid className="h-full p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Account Total
              </span>
              <p className="font-display text-4xl font-bold tracking-tight font-mono tabular-nums">
                {metrics.totalDependencies}
              </p>
              <p className="text-sm font-semibold text-[var(--text-primary)]">Packages Scanned</p>
              <p className="text-xs text-[var(--text-secondary)]">
                From {metrics.totalDeclarations} total declarations across npm and PyPI.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border-subtle)]">
              {metrics.vulnerableDeps > 0 && (
                <Badge tone="vuln">{metrics.vulnerableDeps} with vulnerabilities</Badge>
              )}
              {metrics.confirmedAbsent > 0 && (
                <Badge tone="absent">{metrics.confirmedAbsent} not found</Badge>
              )}
              {metrics.needsReviewPackages > 0 && (
                <Badge tone="uncertain">{metrics.needsReviewPackages} needing review</Badge>
              )}
              {metrics.vulnerableDeps === 0 && metrics.confirmedAbsent === 0 && metrics.needsReviewPackages === 0 && (
                <Badge tone="exists">All scanned units listed without advisory matches</Badge>
              )}
            </div>
          </SpotlightCard>
        </StaggerItem>

        <div className="lg:col-span-7 grid grid-cols-2 gap-4">
          <StaggerItem>
            <SpotlightCard className="h-full p-5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Packages Found</span>
                <PackageCheck className="h-4 w-4 text-emerald-500" aria-hidden="true" />
              </div>
              <p className="font-display text-3xl font-bold font-mono tabular-nums">{metrics.registryExists}</p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Listed on public npm/PyPI (existence ≠ safety)
              </p>
            </SpotlightCard>
          </StaggerItem>

          <StaggerItem>
            <SpotlightCard className="h-full p-5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Packages Not Found</span>
                <AlertTriangle className="h-4 w-4 text-orange-500" aria-hidden="true" />
              </div>
              <p className="font-display text-3xl font-bold font-mono tabular-nums">{metrics.confirmedAbsent}</p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Not found in the selected public directory
              </p>
            </SpotlightCard>
          </StaggerItem>

          <StaggerItem>
            <SpotlightCard className="h-full p-5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--text-secondary)]">With Vulnerabilities</span>
                <ShieldAlert className="h-4 w-4 text-rose-500" aria-hidden="true" />
              </div>
              <p className="font-display text-3xl font-bold font-mono tabular-nums">{metrics.vulnerableDeps}</p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {metrics.uniqueAdvisoriesCount} unique known security issues
              </p>
            </SpotlightCard>
          </StaggerItem>

          <StaggerItem>
            <SpotlightCard className="h-full p-5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Packages Needing Review</span>
                <HelpCircle className="h-4 w-4 text-indigo-400" aria-hidden="true" />
              </div>
              <p className="font-display text-3xl font-bold font-mono tabular-nums">{metrics.needsReviewPackages}</p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Version ranges, unsupported sources, or incomplete checks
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
            {metrics.reportedMaliciousDeps}
          </span>
        </SpotlightCard>
        <SpotlightCard className="p-4 sm:p-5 flex items-center justify-between">
          <span className="text-xs font-medium text-[var(--text-secondary)]">Warning / uncertain findings</span>
          <span className="font-mono text-2xl font-bold tabular-nums">
            {metrics.suspiciousFindings} / {metrics.uncertainFindings}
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

      {/* Recent Scans */}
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
        <CardContent className="divide-y divide-[var(--border-subtle)]">
          {scans.slice(0, 5).map((scan) => (
            <div
              key={scan.scan_id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-[var(--density-row-py)] first:pt-0 last:pb-0"
            >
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
        </CardContent>
      </Card>

      <JobManagement />
    </div>
  );
}
