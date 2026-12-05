import { useRef, useState } from 'react';
import { FileUp, FileText, Play, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input, NativeSelect } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { StrategySelector } from '@/components/scanner/StrategySelector';
import { ScanErrorBanner, ScanProgressNotice } from '@/components/scanner/ScanProgressNotice';
import { DemoReplacePrompt, DemoStatusBar } from '@/components/scanner/DemoBanner';
import {
  BACKEND_LIMITS,
  EXAMPLE_PACKAGE_JSON,
  EXAMPLE_REQUIREMENTS_TXT,
  inferManifestTypeFromFilename,
  validateManifestFile,
} from '@/utils/validation';
import { formatBytes } from '@/utils/formatters';
import { cn } from '@/utils/cn';

export function FileUploadForm({ mutation, onSuccessReport }) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [manifestType, setManifestType] = useState('package.json');
  const [scanName, setScanName] = useState('');
  const [strategy, setStrategy] = useState('hybrid');
  const [aiOrigin, setAiOrigin] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [localError, setLocalError] = useState(null);
  const [demoActive, setDemoActive] = useState(false);
  const [pendingDemoType, setPendingDemoType] = useState(null);

  const handleSelectedFile = async (selected, isDemo = false) => {
    if (!selected) return;
    const err = await validateManifestFile(selected);
    if (err) {
      setLocalError(err);
      setFile(null);
      setDemoActive(false);
      return;
    }
    setLocalError(null);
    setFile(selected);
    setDemoActive(isDemo);
    const inferred = inferManifestTypeFromFilename(selected.name);
    if (inferred) setManifestType(inferred);
  };

  const applyDemoFile = async (targetType) => {
    const isJson = targetType === 'package.json';
    const content = isJson ? EXAMPLE_PACKAGE_JSON : EXAMPLE_REQUIREMENTS_TXT;
    const demoFile = new File([content], targetType, {
      type: isJson ? 'application/json' : 'text/plain',
    });
    setScanName(isJson ? 'Demo Uploaded package.json' : 'Demo Uploaded requirements.txt');
    setPendingDemoType(null);
    await handleSelectedFile(demoFile, true);
  };

  const requestDemoFile = async (targetType) => {
    if (file && !demoActive) {
      setPendingDemoType(targetType);
      return;
    }
    await applyDemoFile(targetType);
  };

  const clearSelectedFile = () => {
    setFile(null);
    setScanName('');
    setDemoActive(false);
    setPendingDemoType(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const dropped = e.dataTransfer?.files?.[0];
    if (dropped) await handleSelectedFile(dropped);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const err = await validateManifestFile(file);
    if (err) {
      setLocalError(err);
      return;
    }
    setLocalError(null);
    try {
      const res = await mutation.mutateAsync({
        file,
        manifest_type: manifestType,
        strategy,
        ai_generated_origin: aiOrigin,
        scan_name: scanName.trim() || undefined,
      });
      onSuccessReport?.(res.report);
    } catch {
      // Handled by mutation.error
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div
        onDragEnter={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className={cn(
          'flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 sm:p-9 text-center transition-all duration-150',
          dragActive
            ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
            : 'border-[var(--border-strong)] bg-[var(--bg-surface-elevated)]/40 hover:border-[var(--accent-primary)]/50'
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".json,.txt"
          aria-label="Upload dependency file"
          className="sr-only"
          onChange={(e) => handleSelectedFile(e.target.files?.[0])}
        />

        <div className="mb-3 rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--accent-soft)] p-3 text-[var(--accent-primary)] shadow-xs">
          <FileUp className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="text-sm font-medium text-[var(--text-primary)]">
          Drop your <code className="font-mono">package.json</code> or{' '}
          <code className="font-mono">requirements.txt</code> file here
        </p>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Up to {formatBytes(BACKEND_LIMITS.maxManifestBytes)} & {BACKEND_LIMITS.maxDependencies} dependencies • Read in memory only, never executed
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => inputRef.current?.click()}
          >
            Choose File from Computer
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => requestDemoFile('package.json')}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Load Demo package.json
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => requestDemoFile('requirements.txt')}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Load Demo requirements.txt
          </Button>
        </div>
      </div>

      <DemoReplacePrompt
        open={Boolean(pendingDemoType)}
        onConfirm={() => pendingDemoType && applyDemoFile(pendingDemoType)}
        onCancel={() => setPendingDemoType(null)}
      />
      <DemoStatusBar demoActive={demoActive} onClear={clearSelectedFile} label="Demo Manifest File Loaded" />

      {file && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="h-4 w-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-mono font-medium text-[var(--text-primary)] truncate">{file.name}</p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {formatBytes(file.size)} • {demoActive ? 'Demonstration sample' : 'Uploaded file'} • Ready to scan
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={clearSelectedFile}
            aria-label="Remove selected file"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3 items-end">
        <div className="space-y-1.5">
          <label htmlFor="upload-manifest-type" className="block text-xs font-semibold text-[var(--text-primary)]">
            File Format
          </label>
          <NativeSelect
            id="upload-manifest-type"
            value={manifestType}
            onChange={(e) => setManifestType(e.target.value)}
          >
            <option value="package.json">package.json (JavaScript / npm)</option>
            <option value="requirements.txt">requirements.txt (Python / PyPI)</option>
          </NativeSelect>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="upload-scan-name" className="block text-xs font-semibold text-[var(--text-primary)]">
            Project or scan name (optional)
          </label>
          <Input
            id="upload-scan-name"
            maxLength={80}
            value={scanName}
            onChange={(e) => setScanName(e.target.value)}
            placeholder="For example, Checkout service"
          />
        </div>

        <div className="flex sm:justify-end">
          <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={mutation.isPending || !file}>
            <Play className="h-4 w-4" />
            {mutation.isPending ? 'Uploading & Scanning...' : 'Upload & Scan File'}
          </Button>
        </div>
      </div>

      {localError && (
        <Alert variant="error" title="File Could Not Be Read">
          {localError}
        </Alert>
      )}

      <StrategySelector
        strategy={strategy}
        onStrategyChange={setStrategy}
        aiGeneratedOrigin={aiOrigin}
        onAiGeneratedOriginChange={setAiOrigin}
        idPrefix="upload"
      />

      <ScanProgressNotice isPending={mutation.isPending} sourceLabel={`uploaded ${manifestType}`} />
      <ScanErrorBanner error={mutation.error} />
    </form>
  );
}
