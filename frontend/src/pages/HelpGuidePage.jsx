import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  Package,
  ScanSearch,
  ShieldAlert,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

const CONCEPTS = [
  {
    icon: Package,
    title: 'What is a software dependency?',
    body: 'Modern apps rely on reusable open-source libraries written by other developers. When an AI assistant generates code, it often tells you to install libraries from a package list like package.json or requirements.txt.',
  },
  {
    icon: BookOpen,
    title: 'What are npm and PyPI?',
    body: 'npm is the main public library directory for JavaScript/Node.js (using package.json). PyPI is the main public directory for Python (using requirements.txt). DepTrust AI checks both.',
  },
  {
    icon: ShieldAlert,
    title: 'What does a vulnerability mean?',
    body: 'A vulnerability is a publicly documented security flaw in a specific version of a package. DepTrust AI queries the OSV database for exact version matches and shows fixed versions when available.',
  },
  {
    icon: AlertTriangle,
    title: 'What does "Package Not Found" mean?',
    body: 'It means the package name does not exist in the public npm or PyPI directory. This can happen because of a typo, a private internal package, or an AI hallucinating a name that sounds real.',
  },
  {
    icon: HelpCircle,
    title: 'What does "Needs Review" mean?',
    body: 'DepTrust AI could not complete a full exact-version security checkâ€”for example, because a version range (like ^18.0.0) was used instead of an exact version, or because a local file/URL was referenced.',
  },
  {
    icon: CheckCircle2,
    title: 'Why doesnâ€™t "Found" mean "100% Safe"?',
    body: 'A package can exist on npm or PyPI and have zero known advisories today, yet still contain an unreported issue or be the wrong package for your project. Always verify names and publishers.',
  },
];

export function HelpGuidePage() {
  return (
    <div className="space-y-7 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-editorial text-2xl sm:text-4xl font-extrabold tracking-tight">
            Help & Beginnerâ€™s Guide
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Plain-English explanations for scanning packages and understanding your security report.
          </p>
        </div>
        <Button asChild size="sm">
          <Link to="/scanner">
            <ScanSearch className="h-4 w-4" />
            Try a Scan Now
          </Link>
        </Button>
      </div>

      {/* Quick 3-Step Guide */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">How to Use DepTrust AI in 3 Simple Steps</CardTitle>
          <CardDescription>No security background required.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3 text-xs">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-4 space-y-1.5">
            <span className="font-mono text-xs font-semibold text-[var(--accent-primary)]">STEP 1</span>
            <p className="text-sm font-semibold text-[var(--text-primary)]">Add packages or upload a file</p>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              Type package names directly, paste your <code className="font-mono">package.json</code> or{' '}
              <code className="font-mono">requirements.txt</code>, paste Python/JavaScript/TypeScript source, or choose project files.
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-4 space-y-1.5">
            <span className="font-mono text-xs font-semibold text-[var(--accent-primary)]">STEP 2</span>
            <p className="text-sm font-semibold text-[var(--text-primary)]">Review clear status badges</p>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              See which packages have known security issues, which ones could not be found, and which need an exact version pin.
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-4 space-y-1.5">
            <span className="font-mono text-xs font-semibold text-[var(--accent-primary)]">STEP 3</span>
            <p className="text-sm font-semibold text-[var(--text-primary)]">Follow the recommended action</p>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              Open <strong>View Details</strong> on any package to see why it was flagged, what fixed versions exist, and how to export your report.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Choose the right input</CardTitle>
          <CardDescription>
            Start with a manifest or lockfile when you have one; source imports cannot prove installed versions.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 text-xs leading-relaxed text-[var(--text-secondary)]">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 p-4 space-y-2">
            <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
              Manifests and lockfiles
            </h3>
            <p>
              <code className="font-mono">package.json</code> and Python requirements describe requested dependencies. Lockfile scans support npm package-lock v1â€“3, Yarn Classic/Berry, pnpm 6/9, Pipfile.lock, Poetry and uv subsets.
            </p>
            <p>
              Lockfiles may omit directness or resolvable edges; conditional, private, workspace and unsupported entries can remain unresolved. Check the reportâ€™s coverage and partial warnings.
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 p-4 space-y-2">
            <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
              Pasted code and repositories
            </h3>
            <p>
              Choose Python, JavaScript or TypeScript before loading the matching source example. Imports are hints: built-ins, local modules, dynamic imports and ambiguous import-to-package mappings may not identify a PyPI/npm dependency.
            </p>
            <p>
              Public GitHub scans fetch a bounded commit-pinned snapshot. Uploaded or fetched source is parsed only; it is never run, installed, or sent to an AI service. Dependency names and known versions are sent to public registries/advisory sources for verification.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Result Badges Legend */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Understanding Result Badges</CardTitle>
          <CardDescription>Each badge uses a distinct icon, label, and color.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 text-xs">
          <div className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] p-3.5">
            <Badge tone="vuln" className="shrink-0 whitespace-nowrap">Vulnerable</Badge>
            <p className="text-[var(--text-secondary)]">
              Known security advisories match this exact version. Update or avoid installing it.
            </p>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] p-3.5">
            <Badge tone="malicious" className="shrink-0 whitespace-nowrap">Reported Malicious</Badge>
            <p className="text-[var(--text-secondary)]">
              Upstream security feeds flagged this package/version as malicious. Do not install.
            </p>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] p-3.5">
            <Badge tone="absent" className="shrink-0 whitespace-nowrap">Not Found</Badge>
            <p className="text-[var(--text-secondary)]">
              Not found in the public registry. Double-check spelling or whether an AI invented the name.
            </p>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] p-3.5">
            <Badge tone="uncertain" className="shrink-0 whitespace-nowrap">Needs Review</Badge>
            <p className="text-[var(--text-secondary)]">
              Version range, unsupported source, or incomplete checkâ€”pin an exact version or check manually.
            </p>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] p-3.5 sm:col-span-2">
            <Badge tone="exists" className="shrink-0 whitespace-nowrap">Found â€¢ No Known Issues</Badge>
            <p className="text-[var(--text-secondary)]">
              Listed in npm or PyPI with no matching known advisories right now. Always verify it is the exact package you meant to use.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Key Concepts Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {CONCEPTS.map((item) => {
          const Icon = item.icon;
          return (
            <SpotlightCard key={item.title} className="p-5 space-y-2">
              <div className="flex items-center gap-2 text-[var(--accent-primary)]">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  {item.title}
                </h3>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{item.body}</p>
            </SpotlightCard>
          );
        })}
      </div>

      <div className="flex justify-end">
        <Button asChild variant="outline">
          <Link to="/scanner">
            Open New Scan
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
