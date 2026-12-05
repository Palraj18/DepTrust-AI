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
  { href: '#how-it-works', label: 'How It Works', external: false },
  { href: '#pipeline', label: 'Pipeline', external: false },
  { href: '#ecosystems', label: 'Ecosystems', external: false },
  { to: '/research', label: 'Research', external: false },
  { to: '/help', label: 'Help & Guide', external: false },
];

export function PublicHeader() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const health = useBackendHealth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] surface-glass">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            className="xl:hidden shrink-0"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open landing navigation"
          >
            <Menu className="h-5 w-5" />
          </Button>
          <Link to="/" className="shrink-0 focus-visible:rounded-lg">
            <DepTrustLogo size={30} className="[&>div]:hidden min-[440px]:[&>div]:flex" />
            <span className="sr-only">DepTrust AI home</span>
          </Link>
        </div>

        <nav aria-label="Landing navigation" className="hidden xl:flex items-center gap-1 text-sm text-[var(--text-secondary)]">
          {LANDING_LINKS.map((item) =>
            item.href ? (
              <a
                key={item.label}
                href={item.href}
                className="rounded-lg px-3 py-1.5 hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)] transition-colors"
              >
                {item.label}
              </a>
            ) : (
              <Link
                key={item.label}
                to={item.to}
                className="rounded-lg px-3 py-1.5 hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)] transition-colors"
              >
                {item.label}
              </Link>
            )
          )}
        </nav>

        <div className="flex items-center gap-2">
          <div
            className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs"
            title={
              health.isSuccess
                ? `Local scanner v${health.data.version} ready`
                : 'Local scanner offline'
            }
          >
            <Activity
              className={`h-3 w-3 ${
                health.isSuccess ? 'text-emerald-500' : health.isLoading ? 'text-amber-500' : 'text-rose-500'
              }`}
              aria-hidden="true"
            />
            <span className="text-[var(--text-secondary)]">
              {health.isSuccess ? 'Scanner Ready' : health.isLoading ? 'Checking...' : 'Offline'}
            </span>
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>

          <AccountMenu />

          <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
            <Link to="/dashboard">Overview</Link>
          </Button>

          <Button asChild size="sm">
            <Link to="/scanner">
              Start Scan
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>

      <DialogPrimitive.Root open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm xl:hidden" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className="fixed inset-y-0 left-0 z-[60] flex w-72 max-w-[85vw] flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl xl:hidden"
          >
            <DialogPrimitive.Title className="sr-only">Landing navigation menu</DialogPrimitive.Title>
            <div className="flex h-16 items-center justify-between border-b border-[var(--border-subtle)] px-4">
              <Link to="/" onClick={() => setMobileMenuOpen(false)}>
                <DepTrustLogo size={28} />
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
