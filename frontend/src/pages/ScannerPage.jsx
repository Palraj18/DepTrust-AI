import { useState } from 'react';
import { AdvancedScanner } from '@/components/scanner/AdvancedScanner';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { FileCode2, FileText, HelpCircle, PackagePlus, Upload } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { ManualScannerForm } from '@/components/scanner/ManualScannerForm';
import { ManifestEditorForm } from '@/components/scanner/ManifestEditorForm';
import { FileUploadForm } from '@/components/scanner/FileUploadForm';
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
    if (report?.job_id) { navigate(`/dashboard?job=${report.job_id}`); return; }
    if (report?.scan_id) {
      navigate(`/results/${report.scan_id}`);
    }
  };

  return (
    <div className="space-y-5 max-w-5xl">
      <p className="text-xs text-[var(--text-secondary)]">Checks use public registry records, exact-version security advisories and explainable rules. Hybrid mode also includes a separately scoped experimental naming-pattern model when available; it cannot establish overall security. <Link to="/research" className="underline">See the research results</Link>.</p>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">New Dependency Scan</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Choose how you want to enter your packages. No files are installed or executed.
          </p>
        </div>
        <Link
          to="/help"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-800 dark:text-cyan-400 hover:underline"
        >
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          New to dependency scanning? Read the guide
        </Link>
      </div>

      <label className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] p-4 text-sm"><input type="checkbox" checked={background} onChange={(event) => setBackground(event.target.checked)} className="mt-1" /><span>Run this scan in the background<span className="mt-1 block text-xs text-[var(--text-secondary)]">Track real progress, return after refresh, or request cancellation from Overview. Your report stays private.</span></span></label>
      <Card className="overflow-hidden">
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
      <AdvancedScanner background={background} onSuccessReport={handleScanSuccess} />
    </div>
  );
}
