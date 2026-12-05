import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { DepTrustLogo } from '@/components/brand/DepTrustLogo';

export function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <svg
        aria-hidden="true"
        role="presentation"
        viewBox="0 0 1200 180"
        className="pointer-events-none select-none w-full h-auto px-4 pt-6 text-[var(--text-primary)]/[0.045]"
      >
        <text
          x="50%"
          y="78%"
          textAnchor="middle"
          fill="currentColor"
          className="font-editorial font-extrabold"
          style={{ fontSize: '122px', letterSpacing: '-0.04em' }}
        >
          DEPTRUST AI
        </text>
      </svg>

      <div className="relative mx-auto max-w-7xl px-4 pb-12 pt-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-12">
          <div className="md:col-span-5 space-y-3">
            <DepTrustLogo size={28} showTagline />
            <p className="max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
              DepTrust AI verifies whether dependencies exist in public registries and whether exact
              pinned versions match known OSV security advisories—without installing packages or executing
              submitted code.
            </p>
            <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-1.5 text-[11px] text-[var(--text-secondary)]">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>Static analysis only • Registry existence never implies 100% safety</span>
            </div>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Workspace
            </h4>
            <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
              <li><Link to="/dashboard" className="hover:text-[var(--text-primary)] transition-colors">Overview</Link></li>
              <li><Link to="/scanner" className="hover:text-[var(--text-primary)] transition-colors">Scan Studio</Link></li>
              <li><Link to="/results" className="hover:text-[var(--text-primary)] transition-colors">Scan Results</Link></li>
              <li><Link to="/history" className="hover:text-[var(--text-primary)] transition-colors">Scan History</Link></li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Analysis
            </h4>
            <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
              <li><Link to="/vulnerabilities" className="hover:text-[var(--text-primary)] transition-colors">Vulnerabilities</Link></li>
              <li><Link to="/explainability" className="hover:text-[var(--text-primary)] transition-colors">Explainability</Link></li>
              <li><Link to="/reports" className="hover:text-[var(--text-primary)] transition-colors">Reports & Export</Link></li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Research & Setup
            </h4>
            <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
              <li><Link to="/research" className="hover:text-[var(--text-primary)] transition-colors">Research Observatory</Link></li>
              <li><Link to="/help" className="hover:text-[var(--text-primary)] transition-colors">Help & Beginner’s Guide</Link></li>
              <li><Link to="/settings" className="hover:text-[var(--text-primary)] transition-colors">Settings & Diagnostics</Link></li>
              <li><Link to="/account" className="hover:text-[var(--text-primary)] transition-colors">My Account</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-6 text-xs text-[var(--text-muted)]">
          <span>
            DepTrust AI — An Explainable Hybrid Framework for Detecting Hallucinated and Risky Software Dependencies in AI-Generated Code.
          </span>
          <span className="font-mono text-[11px]">Local verification workbench • v0.8.1</span>
        </div>
      </div>
    </footer>
  );
}
