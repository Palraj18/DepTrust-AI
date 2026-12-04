import { Link } from 'react-router-dom';
import { Moon, Sun, ArrowRight, Activity } from 'lucide-react';
import { DepTrustLogo } from '@/components/brand/DepTrustLogo';
import { Button } from '@/components/ui/Button';
import { useTheme } from '@/hooks/useTheme';
import { useBackendHealth } from '@/hooks/useBackendHealth';
import { AccountMenu } from '@/components/auth/AccountMenu';

export function PublicHeader() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const health = useBackendHealth();

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] surface-glass">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link to="/" aria-label="DepTrust AI home" className="shrink-0 focus-visible:rounded-lg">
          <DepTrustLogo size={32} className="[&>div]:hidden min-[480px]:[&>div]:flex" />
        </Link>

        <nav aria-label="Landing navigation" className="hidden xl:flex items-center gap-6 text-sm text-[var(--text-secondary)]">
          <a href="#how-it-works" className="hover:text-[var(--text-primary)] transition-colors">
            How It Works
          </a>
          <a href="#ecosystems" className="hover:text-[var(--text-primary)] transition-colors">
            Supported Packages
          </a>
          <Link to="/help" className="hover:text-[var(--text-primary)] transition-colors">
            Help & Guide
          </Link>
          <Link to="/research" className="hover:text-[var(--text-primary)] transition-colors">
            Research
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          <AccountMenu />
          <div
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs"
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
    </header>
  );
}
