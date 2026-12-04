import { useRef, useState } from 'react';
import { FileUp, FileText, Play, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { NativeSelect } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { StrategySelector } from '@/components/scanner/StrategySelector';
import { ScanErrorBanner, ScanProgressNotice } from '@/components/scanner/ScanProgressNotice';
import {
  BACKEND_LIMITS,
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

  const handleSelectedFile = async (selected) => {
    if (!selected) return;
    const err = await validateManifestFile(selected);
    if (err) {
      setLocalError(err);
      setFile(null);
      return;
    }
    setLocalError(null);
    setFile(selected);
    const inferred = inferManifestTypeFromFilename(selected.name);
    if (inferred) setManifestType(inferred);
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
          'flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors',
          dragActive
            ? 'border-cyan-500 bg-cyan-500/10'
            : 'border-[var(--border-strong)] bg-[var(--bg-surface-elevated)]/40 hover:border-cyan-500/50'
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

        <div className="mb-3 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-cyan-500">
          <FileUp className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="text-sm font-medium text-[var(--text-primary)]">
          Drop your <code className="font-mono">package.json</code> or{' '}
          <code className="font-mono">requirements.txt</code> file here
        </p>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Up to {formatBytes(BACKEND_LIMITS.maxManifestBytes)} & {BACKEND_LIMITS.maxDependencies} dependencies • Read in memory only, never executed
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={() => inputRef.current?.click()}
        >
          Choose File from Computer
        </Button>
      </div>

      {file && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="h-4 w-4 text-cyan-500 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-mono font-medium text-[var(--text-primary)] truncate">{file.name}</p>
              <p className="text-[11px] text-[var(--text-muted)]">{formatBytes(file.size)} • Ready to scan</p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => {
              setFile(null);
              if (inputRef.current) inputRef.current.value = '';
            }}
            aria-label="Remove selected file"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1.5 flex-1 max-w-xs">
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

        <Button type="submit" size="lg" disabled={mutation.isPending || !file}>
          <Play className="h-4 w-4" />
          {mutation.isPending ? 'Uploading & Scanning...' : 'Upload & Scan File'}
        </Button>
      </div>

      {localError && (
        <Alert variant="error" title="File Could Not Be Read">
          {localError}
        </Alert>
      )}

      <label className="block space-y-2 text-sm">Project or scan name (optional)<input className="flex h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm" maxLength={80} value={scanName} onChange={(e) => setScanName(e.target.value)} placeholder="For example, Checkout service" /></label>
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
