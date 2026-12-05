import { useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  Activity,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  Command,
  FileJson,
  FlaskConical,
  LayoutDashboard,
  Lightbulb,
  Menu,
  Moon,
  PlusCircle,
  ScanSearch,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { DepTrustLogo } from '@/components/brand/DepTrustLogo';
import { Button } from '@/components/ui/Button';
import { Tooltip, TooltipContent, TooltipTrigger, InfoTooltip } from '@/components/ui/Tooltip';
import { ErrorBoundary } from '@/components/layout/ErrorBoundary';
import { PageTransition } from '@/components/ui/MotionPrimitives';
import { CommandPalette } from '@/components/layout/CommandPalette';
import { useTheme } from '@/hooks/useTheme';
import { useBackendHealth } from '@/hooks/useBackendHealth';
import { useScanSession } from '@/hooks/useScanSession';
import { cn } from '@/utils/cn';
import { AccountMenu } from '@/components/auth/AccountMenu';

const SIDEBAR_STORAGE_KEY = 'deptrust.ui.sidebarCollapsed';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, group: 'Workspace' },
  { to: '/scanner', label: 'New Scan', icon: ScanSearch, group: 'Workspace' },
  { to: '/results', label: 'Scan Results', icon: ShieldCheck, group: 'Workspace' },
  { to: '/history', label: 'Scan History', icon: Clock, group: 'Workspace' },
  { to: '/vulnerabilities', label: 'Vulnerabilities', icon: ShieldAlert, group: 'Analysis' },
  { to: '/explainability', label: 'Explainability', icon: Lightbulb, group: 'Analysis' },
  { to: '/reports', label: 'Reports & Export', icon: FileJson, group: 'Analysis' },
  { to: '/research', label: 'Research & Analytics', icon: FlaskConical, group: 'Explore' },
  { to: '/help', label: 'Help & Guide', icon: BookOpen, group: 'Explore' },
  { to: '/settings', label: 'Settings', icon: Settings, group: 'Explore' },
];

const ROUTE_TITLES = {
  '/dashboard': 'Overview',
  '/scanner': 'Scan Studio',
  '/results': 'Scan Results',
  '/explainability': 'Explainability & Rule Engine',
  '/vulnerabilities': 'Vulnerability Analysis',
  '/reports': 'Reports & Exports',
  '/history': 'Scan History',
  '/research': 'Research Observatory',
  '/help': 'Help & Guide',
  '/settings': 'Settings',
  '/admin': 'Administration',
  '/auth': 'Account Setup',
  '/account': 'My Account',
};

const MotionSpan = motion.span;

export function AppShell() {
  const navigationTrigger = useRef(null);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const toggleSidebar = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { resolvedTheme, toggleTheme } = useTheme();
  const health = useBackendHealth();
  const { activeReport, scans } = useScanSession();
  const location = useLocation();

  const currentTitle =
    ROUTE_TITLES[location.pathname] ||
    (location.pathname.startsWith('/results/')
      ? 'Scan Results'
      : location.pathname.startsWith('/jobs/') && location.pathname.endsWith('/explanation')
      ? 'SHAP Explanation Studio'
      : 'Workspace');

  const isOnScanner = location.pathname === '/scanner';
  const showBreadcrumbScanId =
    activeReport &&
    (location.pathname.startsWith('/results') ||
      location.pathname === '/explainability' ||
      location.pathname === '/vulnerabilities' ||
      location.pathname === '/reports');

  const handleThemeToggle = () => {
    if (typeof document !== 'undefined' && typeof document.startViewTransition === 'function') {
      document.startViewTransition(() => {
        toggleTheme();
      });
    } else {
      toggleTheme();
    }
  };

  const renderNavList = (isMobile = false) => {
    const groups = ['Workspace', 'Analysis', 'Explore'];
    return (
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {groups.map((group) => (
          <div key={group}>
            {(!collapsed || isMobile) && (
              <p className="mb-1.5 px-3 font-mono text-[10px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
                {group}
              </p>
            )}
            <nav aria-label={group} className="space-y-0.5">
              {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                const Icon = item.icon;
                const matchesResults =
                  item.to === '/results' && location.pathname.startsWith('/results/');
                const matchesExplain =
                  item.to === '/explainability' &&
                  location.pathname.startsWith('/jobs/') &&
                  location.pathname.endsWith('/explanation');

                const linkNode = (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => isMobile && setMobileOpen(false)}
                    aria-label={collapsed && !isMobile ? item.label : undefined}
                    className={({ isActive }) => {
                      const active = isActive || matchesResults || matchesExplain;
                      return cn(
                        'relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors',
                        collapsed && !isMobile ? 'justify-center px-2' : '',
                        active
                          ? 'text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]'
                      );
                    }}
                  >
                    {({ isActive }) => {
                      const active = isActive || matchesResults || matchesExplain;
                      return (
                        <>
                          {active && (
                            <MotionSpan
                              layoutId={isMobile ? 'mobileActiveNav' : 'desktopActiveNav'}
                              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                              className="pointer-events-none absolute inset-0 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-primary)]/35 shadow-xs"
                              aria-hidden="true"
                            />
                          )}
                          <Icon
                            className={cn(
                              'relative z-10 h-4 w-4 shrink-0',
                              active ? 'text-[var(--accent-primary)]' : ''
                            )}
                            aria-hidden="true"
                          />
                          {(!collapsed || isMobile) && (
                            <span className="relative z-10 truncate">{item.label}</span>
                          )}
                        </>
                      );
                    }}
                  </NavLink>
                );

                if (collapsed && !isMobile) {
                  return (
                    <Tooltip key={item.to} delayDuration={150}>
                      <TooltipTrigger asChild>{linkNode}</TooltipTrigger>
                      <TooltipContent side="right">{item.label}</TooltipContent>
                    </Tooltip>
                  );
                }
                return linkNode;
              })}
            </nav>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />

      {/* Desktop Floating Obsidian/Ivory Rail Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col shrink-0 sticky top-3 h-[calc(100vh-1.5rem)] m-3 mr-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-xl transition-[width] duration-200 overflow-hidden',
          collapsed ? 'w-[78px]' : 'w-64'
        )}
      >
        <div
          className={cn(
            'relative z-20 flex h-16 items-center justify-between border-b border-[var(--border-subtle)] shrink-0',
            collapsed ? 'px-2.5 gap-1' : 'px-4'
          )}
        >
          <Link to="/" className="min-w-0 shrink-0">
            <DepTrustLogo size={collapsed ? 24 : 28} showText={!collapsed} />
          </Link>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleSidebar}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="h-7 w-7 shrink-0"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        </div>

        {renderNavList(false)}

        {!collapsed && (
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/45 p-4 text-[11px] text-[var(--text-muted)] space-y-2">
            <div className="flex items-center justify-between">
              <span>Session reports</span>
              <span className="font-mono font-semibold text-[var(--text-primary)]">{scans.length}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Isolation</span>
              <span className="font-medium text-[var(--text-secondary)]">Private account</span>
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Navigation Overlay */}
      <DialogPrimitive.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm lg:hidden" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              navigationTrigger.current?.focus();
            }}
            className="fixed inset-y-0 left-0 z-[60] flex w-72 max-w-[85vw] flex-col border-r border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl lg:hidden"
          >
            <DialogPrimitive.Title className="sr-only">Workspace navigation</DialogPrimitive.Title>
            <div className="flex h-16 items-center justify-between border-b border-[var(--border-subtle)] px-4">
              <Link to="/" onClick={() => setMobileOpen(false)}>
                <DepTrustLogo size={28} />
              </Link>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            {renderNavList(true)}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-x-clip">
        <header className="sticky top-2 sm:top-3 z-30 mx-3 sm:mx-6 lg:mx-8 mt-2 sm:mt-3 flex h-14 sm:h-15 items-center justify-between gap-2 sm:gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)]/92 px-3 sm:px-5 shadow-lg backdrop-blur-xl supports-[backdrop-filter]:bg-[var(--bg-canvas)]/84">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden shrink-0"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              ref={navigationTrigger}
            >
              <Menu className="h-5 w-5" />
            </Button>

            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-display text-sm sm:text-base font-bold tracking-tight text-[var(--text-primary)] truncate">
                {currentTitle}
              </span>
              {showBreadcrumbScanId && (
                <Link
                  to={`/results/${activeReport.scan_id}`}
                  className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--text-secondary)] hover:border-[var(--accent-primary)]/45 hover:text-[var(--text-primary)] transition-colors"
                >
                  <span>#{activeReport.scan_id.slice(0, 8)}</span>
                  {activeReport.scan_name && (
                    <span className="max-w-[160px] truncate font-sans text-[11px] text-[var(--text-muted)]">
                      · {activeReport.scan_name}
                    </span>
                  )}
                </Link>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open command palette"
              title="Open command palette (Ctrl+K)"
              className="xl:hidden h-9 w-9 shrink-0"
            >
              <Command className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            </Button>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              title="Open command palette (Ctrl+K)"
              className="hidden xl:inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/80 px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:border-[var(--accent-primary)]/40 hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <Command className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Quick Jump</span>
              <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px]">
                Ctrl K
              </kbd>
            </button>

            <AccountMenu />

            <InfoTooltip
              label={
                health.isSuccess
                  ? `Scanner backend v${health.data.version} online (${health.data.latencyMs} ms response)`
                  : 'Scanner backend offline — open Settings to verify address'
              }
            >
              <Link
                to="/settings"
                className="hidden min-[480px]:inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs hover:border-[var(--border-strong)] transition-colors"
              >
                <Activity
                  className={cn(
                    'h-3.5 w-3.5',
                    health.isSuccess
                      ? 'text-teal-500'
                      : health.isLoading
                      ? 'text-amber-500'
                      : 'text-rose-500'
                  )}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline font-mono text-[11px] text-[var(--text-secondary)]">
                  {health.isSuccess
                    ? 'Scanner Ready'
                    : health.isLoading
                    ? 'Connecting...'
                    : 'Scanner Offline'}
                </span>
              </Link>
            </InfoTooltip>

            <InfoTooltip label={`Switch to ${resolvedTheme === 'dark' ? 'Ivory Light' : 'Obsidian Dark'} theme`}>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleThemeToggle}
                aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
              >
                {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </Button>
            </InfoTooltip>

            {!isOnScanner && (
              <Button asChild size="sm">
                <Link to="/scanner" aria-label="New Scan">
                  <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden min-[420px]:inline">New Scan</span>
                </Link>
              </Button>
            )}
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8 mx-auto w-full max-w-[1440px] [overflow-wrap:anywhere]">
          {health.isError && (
            <div
              role="alert"
              className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-xs"
              style={{
                backgroundColor: 'var(--status-vuln-bg)',
                borderColor: 'var(--status-vuln-border)',
              }}
            >
              <div className="space-y-0.5">
                <p className="font-semibold text-[var(--text-primary)]">
                  Scanner Backend Unavailable
                </p>
                <p className="text-[var(--text-secondary)]">
                  Unable to reach the local DepTrust AI service. Verify the backend server is running before starting a scan.
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => health.refetch()}>
                Retry Connection
              </Button>
            </div>
          )}
          <ErrorBoundary key={location.pathname}>
            <PageTransition key={location.pathname}>
              <Outlet />
            </PageTransition>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
