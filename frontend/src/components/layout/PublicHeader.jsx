import { useState } from 'react';
import { Link } from 'react-router-dom';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Activity, ArrowRight, Menu, Moon, Sun, X } from 'lucide-react';
import { DepTrustLogo } from '@/components/brand/DepTrustLogo';
import { Button } from '@/components/ui/Button';
import { useTheme } from '@/hooks/useTheme';
import { useBackendHealth } from '@/hooks/useBackendHealth';
import { AccountMenu } from '@/components/auth/AccountMenu';

const LANDING_LINKS = [
  { href: '#how-it-works', label: 'How It Works' },
  { href: '#pipeline', label: 'Pipeline' },
  { href: '#ecosystems', label: 'Ecosystems' },
  { to: '/research', label: 'Research' },
  { to: '/help', label: 'Help & Guide' },
];

export function PublicHeader() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const health = useBackendHealth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-2 sm:top-3 z-40 mx-auto w-full max-w-7xl px-2.5 sm:px-6 lg:px-8">
      <div className="flex h-13 sm:h-15 items-center justify-between gap-1.5 sm:gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)]/92 px-2.5 sm:px-4 backdrop-blur-xl shadow-[0_14px_34px_-18px_rgba(0,0,0,0.48)] supports-[backdrop-filter]:bg-[var(--bg-canvas)]/84">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden h-9 w-9 shrink-0"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open landing navigation"
          >
            <Menu className="h-5 w-5" />
          </Button>
          <Link to="/" className="shrink-0 focus-visible:rounded-lg">
            <DepTrustLogo size={25} className="[&>div]:hidden min-[420px]:[&>div]:flex" />
            <span className="sr-only">DepTrust AI home</span>
          </Link>
        </div>

        <nav aria-label="Landing navigation" className="hidden lg:flex items-center gap-0.5 text-xs font-medium text-[var(--text-secondary)]">
          {LANDING_LINKS.map((item) =>
            item.href ? (
              <a
                key={item.label}
                href={item.href}
                className="whitespace-nowrap rounded-xl px-2.5 py-1.5 hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)] transition-colors"
              >
                {item.label}
              </a>
            ) : (
              <Link
                key={item.label}
                to={item.to}
                className="whitespace-nowrap rounded-xl px-2.5 py-1.5 hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)] transition-colors"
              >
                {item.label}
              </Link>
            )
          )}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <div
            className="hidden xl:inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/80 px-2.5 py-1 text-[11px]"
            title={
              health.isSuccess
                ? `Local scanner v${health.data.version} ready`
                : 'Local scanner offline'
            }
          >
            <Activity
              className={`h-3 w-3 shrink-0 ${
                health.isSuccess ? 'text-emerald-400' : health.isLoading ? 'text-amber-400' : 'text-rose-400'
              }`}
              aria-hidden="true"
            />
            <span className="font-mono text-[var(--text-secondary)]">
              {health.isSuccess ? 'Scanner Ready' : health.isLoading ? 'Checking...' : 'Offline'}
            </span>
          </div>

          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 shrink-0"
            onClick={toggleTheme}
            aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>

          <AccountMenu />

          <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex whitespace-nowrap">
            <Link to="/dashboard">Overview</Link>
          </Button>

          <Button asChild size="sm" className="whitespace-nowrap px-2.5 sm:px-3.5 text-xs">
            <Link to="/scanner">
              <span className="min-[360px]:hidden">Scan</span>
              <span className="hidden min-[360px]:inline">Start Scan</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>

      <DialogPrimitive.Root open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm lg:hidden" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className="fixed inset-y-0 left-0 z-[60] flex w-72 max-w-[85vw] flex-col border-r border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl lg:hidden"
          >
            <DialogPrimitive.Title className="sr-only">Landing navigation menu</DialogPrimitive.Title>
            <div className="flex h-16 items-center justify-between border-b border-[var(--border-subtle)] px-4">
              <Link to="/" onClick={() => setMobileMenuOpen(false)}>
                <DepTrustLogo size={26} />
              </Link>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <nav aria-label="Mobile landing navigation" className="flex-1 space-y-1 p-4 text-sm">
              {LANDING_LINKS.map((item) =>
                item.href ? (
                  <a
                    key={item.label}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center rounded-xl px-3 py-2.5 font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]"
                  >
                    {item.label}
                  </a>
                ) : (
                  <Link
                    key={item.label}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center rounded-xl px-3 py-2.5 font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]"
                  >
                    {item.label}
                  </Link>
                )
              )}
              <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2">
                <Button asChild variant="outline" className="w-full justify-start">
                  <Link to="/dashboard" onClick={() => setMobileMenuOpen(false)}>
                    Workspace Overview
                  </Link>
                </Button>
                <Button asChild className="w-full justify-start">
                  <Link to="/scanner" onClick={() => setMobileMenuOpen(false)}>
                    Start New Scan
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </nav>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </header>
  );
}
