import { useState } from 'react';
import { Play, Sparkles, Eraser } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { CodeEditorSurface, Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { StrategySelector } from '@/components/scanner/StrategySelector';
import { ScanErrorBanner, ScanProgressNotice } from '@/components/scanner/ScanProgressNotice';
import { DemoReplacePrompt, DemoStatusBar } from '@/components/scanner/DemoBanner';
import {
  BACKEND_LIMITS,
  EXAMPLE_PACKAGE_JSON,
  EXAMPLE_REQUIREMENTS_TXT,
  validateManifestText,
} from '@/utils/validation';
import { formatBytes } from '@/utils/formatters';

export function ManifestEditorForm({ manifestType, mutation, onSuccessReport }) {
  const [content, setContent] = useState('');
  const [scanName, setScanName] = useState('');
  const [strategy, setStrategy] = useState('hybrid');
  const [aiOrigin, setAiOrigin] = useState(false);
  const [localError, setLocalError] = useState(null);
  const [demoActive, setDemoActive] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);

  const byteCount = new TextEncoder().encode(content).length;
  const lineCount = content ? content.split(/\r\n|\r|\n/).length : 0;

  const applyDemo = () => {
    setLocalError(null);
    setContent(manifestType === 'package.json' ? EXAMPLE_PACKAGE_JSON : EXAMPLE_REQUIREMENTS_TXT);
    setScanName(
      manifestType === 'package.json'
        ? 'DepTrust package.json Demo'
        : 'DepTrust requirements.txt Demo'
    );
    setDemoActive(true);
    setConfirmReplace(false);
  };

  const handleLoadExample = () => {
    if (!demoActive && content.trim().length > 0) {
      setConfirmReplace(true);
      return;
    }
    applyDemo();
  };

  const handleClear = () => {
    setContent('');
    setScanName('');
    setLocalError(null);
    setDemoActive(false);
    setConfirmReplace(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationError = validateManifestText(manifestType, content);
    if (validationError) {
      setLocalError(validationError);
      return;
    }
    setLocalError(null);
    try {
      const res = await mutation.mutateAsync({
        manifest_type: manifestType,
        content,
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[var(--text-secondary)]">
          {manifestType === 'package.json'
            ? 'Paste your JavaScript package.json below. DepTrust checks all dependency sections without running install scripts.'
            : 'Paste your Python requirements.txt below. External includes and URLs are flagged safely without downloading.'}
        </p>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleLoadExample}>
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Load Demo {manifestType}
          </Button>
          {content && !demoActive && (
            <Button type="button" variant="ghost" size="sm" onClick={handleClear}>
              <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </Button>
          )}
        </div>
      </div>

      <DemoReplacePrompt open={confirmReplace} onConfirm={applyDemo} onCancel={() => setConfirmReplace(false)} />
      <DemoStatusBar demoActive={demoActive} onClear={handleClear} label={`Demo ${manifestType} Loaded`} />

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <label htmlFor={`manifest-editor-${manifestType}`} className="font-semibold text-[var(--text-secondary)]">
            {manifestType} Contents
          </label>
          <span className="font-mono">
            {lineCount} lines • {formatBytes(byteCount)} / {formatBytes(BACKEND_LIMITS.maxManifestBytes)}
          </span>
        </div>
        <CodeEditorSurface
          id={`manifest-editor-${manifestType}`}
          rows={10}
          languageLabel={manifestType === 'package.json' ? 'JSON' : 'PIP'}
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            if (localError) setLocalError(null);
          }}
          placeholder={
            manifestType === 'package.json'
              ? '{\n  "dependencies": {\n    "lodash": "4.17.20"\n  }\n}'
              : 'requests==2.19.1\nnumpy>=1.26'
          }
          className="min-h-[210px]"
        />
      </div>

      {localError && (
        <Alert variant="error" title="Please Fix This Input">
          {localError}
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 items-end">
        <div className="space-y-1.5">
          <label htmlFor={`manifest-name-${manifestType}`} className="block text-xs font-semibold text-[var(--text-primary)]">
            Project or scan name (optional)
          </label>
          <Input
            id={`manifest-name-${manifestType}`}
            maxLength={80}
            value={scanName}
            onChange={(e) => setScanName(e.target.value)}
            placeholder="For example, Checkout service"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3">
          <span className="text-[11px] text-[var(--text-muted)]">
            Only package names & versions are sent to public lookups.
          </span>
          <Button type="submit" size="lg" disabled={mutation.isPending}>
            <Play className="h-4 w-4" />
            {mutation.isPending ? 'Scanning...' : `Scan ${manifestType}`}
          </Button>
        </div>
      </div>

      <StrategySelector
        strategy={strategy}
        onStrategyChange={setStrategy}
        aiGeneratedOrigin={aiOrigin}
        onAiGeneratedOriginChange={setAiOrigin}
        idPrefix={manifestType}
      />

      <ScanProgressNotice isPending={mutation.isPending} sourceLabel={manifestType} />
      <ScanErrorBanner error={mutation.error} />
    </form>
  );
}
