import { Link } from 'react-router-dom';
import { DepTrustLogo } from '@/components/brand/DepTrustLogo';

export function Footer() {
  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2 space-y-3">
            <DepTrustLogo size={28} showTagline />
            <p className="max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
              DepTrust AI checks whether packages actually exist in public registries and whether
              exact versions have known security advisories. It never runs uploaded code or claims
              that any package is 100% safe.
            </p>
          </div>
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Scanner
            </h4>
            <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
              <li><Link to="/dashboard" className="hover:text-[var(--text-primary)]">Overview</Link></li>
              <li><Link to="/scanner" className="hover:text-[var(--text-primary)]">New Scan</Link></li>
              <li><Link to="/results" className="hover:text-[var(--text-primary)]">Scan Results</Link></li>
              <li><Link to="/history" className="hover:text-[var(--text-primary)]">Scan History</Link></li>
            </ul>
          </div>
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Learn & Configure
            </h4>
            <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
              <li><Link to="/help" className="hover:text-[var(--text-primary)]">Help & Guide</Link></li>
              <li><Link to="/research" className="hover:text-[var(--text-primary)]">Research & Analytics</Link></li>
              <li><Link to="/settings" className="hover:text-[var(--text-primary)]">Settings</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-6 text-xs text-[var(--text-muted)]">
          <span>
            DepTrust AI — An Explainable Hybrid Framework for Detecting Hallucinated and Risky Software Dependencies in AI-Generated Code.
          </span>
          <span>Local-only verification workbench</span>
        </div>
      </div>
    </footer>
  );
}
