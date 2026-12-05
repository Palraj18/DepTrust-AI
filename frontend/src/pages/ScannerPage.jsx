import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Clock, FileCode2, FileText, HelpCircle, PackagePlus, ShieldCheck, Terminal, Upload } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { Badge } from '@/components/ui/Badge';
import { ManualScannerForm } from '@/components/scanner/ManualScannerForm';
import { ManifestEditorForm } from '@/components/scanner/ManifestEditorForm';
import { FileUploadForm } from '@/components/scanner/FileUploadForm';
import { AdvancedScanner } from '@/components/scanner/AdvancedScanner';
import {
  useManifestScanMutation,
  useManualScanMutation,
  useUploadScanMutation,
} from '@/hooks/useScanMutations';

const VALID_MODES = ['manual', 'package.json', 'requirements.txt', 'upload'];

export function ScannerPage() {
  const [background, setBackground] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const rawMode = searchParams.get('mode');
  const mode = VALID_MODES.includes(rawMode) ? rawMode : 'manual';
  const navigate = useNavigate();

  const manualMutation = useManualScanMutation(background);
  const manifestMutation = useManifestScanMutation(background);
  const uploadMutation = useUploadScanMutation(background);

  const handleModeChange = (nextMode) => {
    setSearchParams({ mode: nextMode }, { replace: true });
  };

  const handleScanSuccess = (report) => {
    if (report?.job_id) {
      navigate(`/dashboard?job=${report.job_id}`);
      return;
    }
    if (report?.scan_id) {
      navigate(`/results/${report.scan_id}`);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {/* IDE Studio Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="exists">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              Static Analysis Only
            </Badge>
            <span className="font-mono text-[11px] text-[var(--text-muted)]">
              npm • PyPI • OSV • CycloneDX
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight">
            New Dependency Scan
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-2xl">
            Verify package lists, manifests, lockfiles, source imports, ZIP archives, or public GitHub
            repositories. Checks use public registry records, exact-version advisories, and explainable
            rules; hybrid mode includes the separately scoped experimental naming-pattern model.{' '}
            <Link to="/research" className="font-medium text-[var(--accent-primary)] underline">
              See the research results
            </Link>
            .
          </p>
        </div>

        <Link
          to="/help"
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--accent-primary)] hover:border-[var(--border-strong)] transition-colors shrink-0"
        >
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          New to dependency scanning? Read the guide
        </Link>
      </div>

      {/* Unified Background Processing Control Bar */}
      <SpotlightCard glass className="p-4 sm:p-5">
        <label className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer text-sm">
          <div className="flex items-start gap-3.5">
            <input
              type="checkbox"
              checked={background}
              onChange={(event) => setBackground(event.target.checked)}
              className="mt-1 h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent-primary)] cursor-pointer shrink-0"
            />
            <div className="space-y-0.5">
              <span className="inline-flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                <Clock className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                Run this scan in the background
              </span>
              <span className="block text-xs text-[var(--text-secondary)]">
                Track real progress, return after refresh, or request cancellation from Overview. Your report stays private.
              </span>
            </div>
          </div>
          <Badge tone={background ? 'uncertain' : 'exists'} className="self-start sm:self-center shrink-0">
            {background ? 'Durable Queue' : 'Instant Synchronous'}
          </Badge>
        </label>
      </SpotlightCard>

      {/* IDE Quick-Input Workbench */}
      <Card beam className="overflow-hidden">
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 px-4 py-3 sm:px-6 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Terminal className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                Package Lists & Direct Manifests
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Fastest check for manual package entries, <code className="font-mono">package.json</code>, or <code className="font-mono">requirements.txt</code>.
              </p>
            </div>
          </div>
          <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 font-mono text-[10.5px] text-[var(--text-muted)]">
            {background ? 'Mode: Durable Background Queue' : 'Mode: Instant Synchronous'}
          </span>
        </div>

        <CardContent className="p-4 sm:p-6">
          <Tabs value={mode} onValueChange={handleModeChange}>
            <TabsList className="w-full justify-start">
              <TabsTrigger value="manual">
                <PackagePlus className="h-4 w-4" />
                Enter Package Names
              </TabsTrigger>
              <TabsTrigger value="package.json">
                <FileCode2 className="h-4 w-4" />
                Paste package.json
              </TabsTrigger>
              <TabsTrigger value="requirements.txt">
                <FileText className="h-4 w-4" />
                Paste requirements.txt
              </TabsTrigger>
              <TabsTrigger value="upload">
                <Upload className="h-4 w-4" />
                Upload a File
              </TabsTrigger>
            </TabsList>

            <TabsContent value="manual">
              <ManualScannerForm
                mutation={manualMutation}
                onSuccessReport={handleScanSuccess}
              />
            </TabsContent>

            <TabsContent value="package.json">
              <ManifestEditorForm
                key="package.json"
                manifestType="package.json"
                mutation={manifestMutation}
                onSuccessReport={handleScanSuccess}
              />
            </TabsContent>

            <TabsContent value="requirements.txt">
              <ManifestEditorForm
                key="requirements.txt"
                manifestType="requirements.txt"
                mutation={manifestMutation}
                onSuccessReport={handleScanSuccess}
              />
            </TabsContent>

            <TabsContent value="upload">
              <FileUploadForm
                mutation={uploadMutation}
                onSuccessReport={handleScanSuccess}
              />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Project, Source Code, Lockfile, ZIP & GitHub IDE Studio */}
      <AdvancedScanner background={background} onSuccessReport={handleScanSuccess} />
    </div>
  );
}
