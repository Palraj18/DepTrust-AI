import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Code2,
  Download,
  Eraser,
  FileArchive,
  FileCode2,
  FolderUp,
  HelpCircle,
  Lock,
  Play,
  Sparkles,
  Trash2,
  GitBranch,
} from 'lucide-react';
import { apiRequest } from '@/api/client';
import { useScanSession } from '@/hooks/useScanSession';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { CodeEditorSurface, Input, NativeSelect } from '@/components/ui/Input';
import { InfoTooltip } from '@/components/ui/Tooltip';
import { DemoReplacePrompt, DemoStatusBar } from '@/components/scanner/DemoBanner';
import { STRATEGY_META } from '@/utils/classification';
import { formatBytes } from '@/utils/formatters';
import {
  DEMO_GITHUB_REPO,
  DEMO_LOCKFILE_EXAMPLES,
  DEMO_MANIFEST_EXAMPLES,
  DEMO_SOURCE_EXAMPLES,
  buildDemoFileObjects,
  buildDemoProjectZipBlob,
  buildDemoProjectZipFile,
} from '@/utils/demoFixtures';
import { cn } from '@/utils/cn';

const ADVANCED_MODES = [
  { id: 'source', label: 'Source Code', icon: Code2 },
  { id: 'manifest', label: 'TOML / Pipfile', icon: FileCode2 },
  { id: 'lockfile', label: 'Lockfile', icon: Lock },
  { id: 'files', label: 'Multi-File', icon: FolderUp },
  { id: 'zip', label: 'ZIP Archive', icon: FileArchive },
  { id: 'github', label: 'GitHub Repo', icon: GitBranch },
];

export function AdvancedScanner({ onSuccessReport, background = false }) {
  const [mode, setMode] = useState('source');
  const [name, setName] = useState('');
  const [path, setPath] = useState('app.py');
  const [content, setContent] = useState('');
  const [language, setLanguage] = useState('auto');
  const [manifestFormat, setManifestFormat] = useState('pyproject.toml');
  const [lockfileFormat, setLockfileFormat] = useState('package-lock.json');
  const [files, setFiles] = useState([]);
  const [url, setUrl] = useState('');
  const [ref, setRef] = useState('');
  const [strategy, setStrategy] = useState('hybrid');
  const [aliases, setAliases] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [demoActive, setDemoActive] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const fileInputRef = useRef(null);
  const submitting = useRef(false);
  const { addScanReport } = useScanSession();
  const queries = useQueryClient();
  const { user } = useAuth();

  const selectMode = (next) => {
    setMode(next);
    setFiles([]);
    setError('');
    setDemoActive(false);
    setPendingAction(null);
    setName('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (next === 'manifest') {
      setManifestFormat('pyproject.toml');
      setPath('pyproject.toml');
      setContent('');
    }
    if (next === 'lockfile') {
      setLockfileFormat('package-lock.json');
      setPath('package-lock.json');
      setContent('');
    }
    if (next === 'source') {
      setPath('app.py');
      setContent('');
    }
  };

  const applySourceExample = () => {
    const extension = path.split('.').pop()?.toLowerCase();
    const selected =
      language === 'auto'
        ? ['ts', 'tsx', 'mts', 'cts'].includes(extension)
          ? 'typescript'
          : ['js', 'jsx', 'mjs', 'cjs'].includes(extension)
          ? 'javascript'
          : 'python'
        : language;
    const example = DEMO_SOURCE_EXAMPLES[selected];
    setPath(example.path);
    setLanguage(selected);
    setContent(example.content);
    setName(example.projectName);
    setAliases(selected === 'python' ? '' : example.aliases);
    setDemoActive(true);
    setPendingAction(null);
    setError('');
  };

  const applyManifestExample = (fmt = manifestFormat) => {
    const example = DEMO_MANIFEST_EXAMPLES[fmt] || DEMO_MANIFEST_EXAMPLES['pyproject.toml'];
    setManifestFormat(fmt);
    setPath(example.path);
    setName(example.projectName);
    setContent(example.content);
    setDemoActive(true);
    setPendingAction(null);
    setError('');
  };

  const applyLockfileExample = (fmt = lockfileFormat) => {
    const example = DEMO_LOCKFILE_EXAMPLES[fmt] || DEMO_LOCKFILE_EXAMPLES['package-lock.json'];
    setLockfileFormat(fmt);
    setPath(example.path);
    setName(example.projectName);
    setContent(example.content);
    setDemoActive(true);
    setPendingAction(null);
    setError('');
  };

  const applyMultiFileDemo = () => {
    setFiles(buildDemoFileObjects());
    setName('DepTrust Multi-File Project Demo');
    setDemoActive(true);
    setPendingAction(null);
    setError('');
  };

  const applyZipDemo = () => {
    setFiles([buildDemoProjectZipFile()]);
    setName('DepTrust Demo Project ZIP');
    setDemoActive(true);
    setPendingAction(null);
    setError('');
  };

  const downloadDemoZip = () => {
    const blob = buildDemoProjectZipBlob();
    const blobUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = blobUrl;
    anchor.download = 'deptrust-demo-project.zip';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  };

  const applyGithubDemo = () => {
    setUrl(DEMO_GITHUB_REPO.url);
    setRef(DEMO_GITHUB_REPO.ref);
    setName(DEMO_GITHUB_REPO.projectName);
    setDemoActive(true);
    setPendingAction(null);
    setError('');
  };

  const hasCustomInput = () => {
    if (demoActive) return false;
    if (['source', 'manifest', 'lockfile'].includes(mode)) return content.trim().length > 0;
    if (['files', 'zip'].includes(mode)) return files.length > 0;
    if (mode === 'github') return url.trim().length > 0;
    return false;
  };

  const requestDemo = (fn) => {
    if (hasCustomInput()) {
      setPendingAction(() => fn);
      return;
    }
    fn();
  };

  const clearCurrentMode = () => {
    setDemoActive(false);
    setPendingAction(null);
    setError('');
    setName('');
    if (mode === 'source') {
      setPath('app.py');
      setContent('');
      setAliases('');
    } else if (mode === 'manifest') {
      setPath(manifestFormat);
      setContent('');
    } else if (mode === 'lockfile') {
      setPath(lockfileFormat);
      setContent('');
    } else if (['files', 'zip'].includes(mode)) {
      setFiles([]);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } else if (mode === 'github') {
      setUrl('');
      setRef('');
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setError('');
    setPending(true);
    try {
      let result;
      const options = { scan_name: name.trim() || undefined, strategy };
      if (mode === 'github') {
        result = await apiRequest(background ? '/api/v1/jobs/github' : '/api/v1/project/github', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...options, url, ref: ref || null }),
          timeoutMs: 180000,
        });
      } else if (mode === 'source' || mode === 'manifest' || mode === 'lockfile') {
        result = await apiRequest(background ? '/api/v1/jobs/project' : '/api/v1/project/files', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...options,
            mode,
            aliases: aliases
              .split(',')
              .map((x) => x.trim())
              .filter(Boolean),
            files: [{ path, content, language: mode === 'source' ? language : 'auto' }],
          }),
          timeoutMs: 180000,
        });
      } else {
        if (!files.length) throw new Error('Choose supported files or a single project ZIP.');
        const body = new FormData();
        files.forEach((file) => body.append('files', file));
        body.append('strategy', strategy);
        if (options.scan_name) body.append('scan_name', options.scan_name);
        body.append('language', language);
        result = await apiRequest(background ? '/api/v1/jobs/uploads' : '/api/v1/project/uploads', {
          method: 'POST',
          body,
          timeoutMs: 180000,
        });
      }
      if (background) {
        queries.invalidateQueries({ queryKey: ['jobs', user?.id] });
        onSuccessReport({ ...result.data, job_id: result.data.id });
        return;
      }
      addScanReport(result.data);
      queries.invalidateQueries({ queryKey: ['history', user?.id] });
      queries.invalidateQueries({ queryKey: ['dashboard', user?.id] });
      onSuccessReport(result.data);
    } catch (failure) {
      setError(failure.message);
    } finally {
      submitting.current = false;
      setPending(false);
    }
  };

  return (
    <Card id="advanced-scanner" className="overflow-hidden">
      <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/55 px-4 py-3.5 sm:px-6 flex flex-wrap items-center justify-between gap-2">
        <div>
          <CardTitle>Source code & project scans</CardTitle>
          <CardDescription>
            Static AST & lockfile analysis. Files are never run or installed; only dependency identifiers and versions go to registry/advisory services.
          </CardDescription>
        </div>
        <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 font-mono text-[10.5px] text-[var(--text-muted)]">
          Graph • SBOM • Upgrade Checks
        </span>
      </div>

      <CardContent className="p-4 sm:p-6 space-y-5">
        {/* Visual IDE Mode Switcher Dock */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2" aria-label="Quick project mode switcher">
          {ADVANCED_MODES.map((item) => {
            const Icon = item.icon;
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectMode(item.id)}
                className={cn(
                  'flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-all cursor-pointer text-left',
                  active
                    ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-soft)] text-[var(--text-primary)] shadow-xs'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/45 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                )}
              >
                <Icon className={cn('h-3.5 w-3.5 shrink-0', active && 'text-[var(--accent-primary)]')} aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={submit} className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Left Editor Canvas */}
          <div className="lg:col-span-8 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="adv-scan-mode" className="block text-xs font-semibold text-[var(--text-primary)]">
                  Advanced scan mode
                </label>
                <NativeSelect
                  id="adv-scan-mode"
                  value={mode}
                  onChange={(event) => selectMode(event.target.value)}
                >
                  <option value="source">Source Code Scan — paste</option>
                  <option value="manifest">Manifest Scan — TOML / Pipfile</option>
                  <option value="lockfile">Lockfile Scan — paste</option>
                  <option value="files">Individual / Multiple File Scan</option>
                  <option value="zip">Project ZIP Scan</option>
                  <option value="github">GitHub Repository Scan</option>
                </NativeSelect>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="adv-project-name" className="block text-xs font-semibold text-[var(--text-primary)]">
                  Project name (optional)
                </label>
                <Input
                  id="adv-project-name"
                  maxLength={80}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="For example, Payments microservice"
                />
              </div>
            </div>

            <DemoReplacePrompt
              open={Boolean(pendingAction)}
              onConfirm={() => pendingAction?.()}
              onCancel={() => setPendingAction(null)}
            />
            <DemoStatusBar
              demoActive={demoActive}
              onClear={clearCurrentMode}
              label={`Demo ${ADVANCED_MODES.find((m) => m.id === mode)?.label || ''} Loaded`}
            />

            {['source', 'manifest', 'lockfile'].includes(mode) && (
              <div className="space-y-4">
                {mode === 'manifest' && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 text-xs" role="group" aria-label="Manifest format">
                      {Object.keys(DEMO_MANIFEST_EXAMPLES).map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => {
                            setManifestFormat(fmt);
                            setPath(fmt);
                            if (demoActive) applyManifestExample(fmt);
                          }}
                          className={cn(
                            'rounded-lg px-2.5 py-1 font-mono transition-colors cursor-pointer',
                            manifestFormat === fmt
                              ? 'bg-[var(--accent-soft)] text-[var(--text-primary)] font-semibold'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          )}
                        >
                          {fmt}
                        </button>
                      ))}
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={() => requestDemo(() => applyManifestExample(manifestFormat))}>
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      Load Demo {manifestFormat}
                    </Button>
                  </div>
                )}

                {mode === 'lockfile' && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex flex-wrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 text-xs" role="group" aria-label="Lockfile format">
                      {Object.keys(DEMO_LOCKFILE_EXAMPLES).map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => {
                            setLockfileFormat(fmt);
                            setPath(fmt);
                            if (demoActive) applyLockfileExample(fmt);
                          }}
                          className={cn(
                            'rounded-lg px-2.5 py-1 font-mono transition-colors cursor-pointer',
                            lockfileFormat === fmt
                              ? 'bg-[var(--accent-soft)] text-[var(--text-primary)] font-semibold'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          )}
                        >
                          {fmt}
                        </button>
                      ))}
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={() => requestDemo(() => applyLockfileExample(lockfileFormat))}>
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      Load Demo {lockfileFormat}
                    </Button>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="adv-file-path" className="block text-xs font-semibold text-[var(--text-primary)]">
                    File path
                  </label>
                  <Input
                    id="adv-file-path"
                    required
                    maxLength={240}
                    value={path}
                    onChange={(event) => setPath(event.target.value)}
                    className="font-mono text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="adv-content" className="block text-xs font-semibold text-[var(--text-primary)]">
                      {mode === 'source' ? 'Source code' : 'Manifest or lockfile content'}
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      {mode === 'source' && (
                        <Button type="button" variant="outline" size="sm" onClick={() => requestDemo(applySourceExample)}>
                          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          Load source example
                        </Button>
                      )}
                      {content && (
                        <Button type="button" variant="ghost" size="sm" onClick={clearCurrentMode}>
                          <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                          Clear
                        </Button>
                      )}
                    </div>
                  </div>
                  <CodeEditorSurface
                    id="adv-content"
                    required
                    className="min-h-56"
                    languageLabel={mode.toUpperCase()}
                    maxLength={262144}
                    value={content}
                    onChange={(event) => setContent(event.target.value)}
                  />
                  {mode === 'source' && (
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Select Python, JavaScript or TypeScript below (or use the file extension), then click Load source example.
                    </p>
                  )}
                </div>
              </div>
            )}

            {['source', 'files'].includes(mode) && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="adv-language" className="block text-xs font-semibold text-[var(--text-primary)]">
                    Language
                  </label>
                  <NativeSelect
                    id="adv-language"
                    value={language}
                    onChange={(event) => setLanguage(event.target.value)}
                  >
                    <option value="auto">Detect from file extension</option>
                    <option value="python">Python</option>
                    <option value="javascript">JavaScript / JSX</option>
                    <option value="typescript">TypeScript / TSX</option>
                  </NativeSelect>
                </div>

                {mode === 'source' && (
                  <div className="space-y-1.5">
                    <label htmlFor="adv-aliases" className="block text-xs font-semibold text-[var(--text-primary)]">
                      Local alias prefixes (comma-separated)
                    </label>
                    <Input
                      id="adv-aliases"
                      maxLength={1000}
                      placeholder="@/, ~components/"
                      value={aliases}
                      onChange={(event) => setAliases(event.target.value)}
                      className="font-mono text-xs"
                    />
                  </div>
                )}
              </div>
            )}

            {['files', 'zip'].includes(mode) && (
              <div className="space-y-3">
                <div
                  className={cn(
                    'rounded-2xl border-2 border-dashed p-6 transition-colors',
                    dragging
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-surface-elevated)]/40 hover:border-[var(--accent-primary)]/50'
                  )}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragging(false);
                    setDemoActive(false);
                    setFiles(Array.from(event.dataTransfer.files));
                  }}
                >
                  <label className="block space-y-2 text-xs font-semibold text-[var(--text-primary)]">
                    <span>{mode === 'zip' ? 'Project ZIP file' : 'Source, manifest or lockfiles'}</span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple={mode === 'files'}
                      accept={
                        mode === 'zip'
                          ? '.zip'
                          : '.js,.jsx,.mjs,.cjs,.ts,.tsx,.mts,.cts,.py,.json,.txt,.toml,.lock,.yaml,Pipfile'
                      }
                      onChange={(event) => {
                        setDemoActive(false);
                        setFiles(Array.from(event.target.files || []));
                      }}
                      className="block max-w-full cursor-pointer text-xs font-normal text-[var(--text-secondary)] file:mr-3 file:rounded-xl file:border file:border-[var(--border-strong)] file:bg-[var(--bg-surface)] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[var(--text-primary)]"
                    />
                  </label>
                  <p className="mt-2 break-words text-xs text-[var(--text-secondary)]">
                    Choose files or drag them here. ZIP: 4 MiB compressed, 8 MiB expanded. Up to 100 supported files, 256 KiB each.
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {mode === 'files' ? (
                      <Button type="button" variant="outline" size="sm" onClick={() => requestDemo(applyMultiFileDemo)}>
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        Load Multi-File Demo
                      </Button>
                    ) : (
                      <>
                        <Button type="button" variant="outline" size="sm" onClick={() => requestDemo(applyZipDemo)}>
                          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          Load Demo ZIP
                        </Button>
                        <Button type="button" variant="secondary" size="sm" onClick={downloadDemoZip}>
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          Download Demo ZIP
                        </Button>
                      </>
                    )}
                    {files.length > 0 && (
                      <Button type="button" variant="ghost" size="sm" onClick={clearCurrentMode}>
                        <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                        Clear All
                      </Button>
                    )}
                  </div>
                </div>

                {files.length > 0 && (
                  <ul className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs">
                    {files.map((file, idx) => (
                      <li
                        key={`${file.name}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/45 px-3 py-2"
                      >
                        <div className="min-w-0 flex flex-wrap items-center gap-2">
                          <span className="font-mono font-medium text-[var(--text-primary)] truncate max-w-[220px]">
                            {file.name}
                          </span>
                          <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                            {file.name.split('.').pop()?.toUpperCase() || 'FILE'}
                          </span>
                          <span className="font-mono text-[11px] text-[var(--text-muted)]">
                            {formatBytes(file.size)}
                          </span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Remove ${file.name}`}
                          onClick={() => {
                            const nextFiles = files.filter((_, i) => i !== idx);
                            setFiles(nextFiles);
                            if (!nextFiles.length) setDemoActive(false);
                          }}
                          className="h-7 w-7 shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-[var(--text-muted)] hover:text-rose-500" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {mode === 'github' && (
              <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/45 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Need a public sample repository for quick verification?
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => requestDemo(applyGithubDemo)}>
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      Load Demo Repository
                    </Button>
                    {url && (
                      <Button type="button" variant="ghost" size="sm" onClick={clearCurrentMode}>
                        <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                        Clear Example
                      </Button>
                    )}
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2 space-y-1.5">
                    <label htmlFor="adv-github-url" className="block text-xs font-semibold text-[var(--text-primary)]">
                      Public GitHub repository URL
                    </label>
                    <Input
                      id="adv-github-url"
                      required
                      type="url"
                      pattern="https://github\.com/[^/]+/[^/?#]+/?"
                      placeholder="https://github.com/pypa/sampleproject"
                      value={url}
                      onChange={(event) => {
                        setDemoActive(false);
                        setUrl(event.target.value);
                      }}
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="adv-github-ref" className="block text-xs font-semibold text-[var(--text-primary)]">
                      Branch or tag (optional)
                    </label>
                    <Input
                      id="adv-github-ref"
                      maxLength={100}
                      value={ref}
                      onChange={(event) => setRef(event.target.value)}
                      placeholder="main"
                      className="font-mono text-xs"
                    />
                  </div>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Public repositories only. The scan records a commit SHA; rate limits, offline environments, or large trees produce explicit errors or partial coverage.
                </p>
              </div>
            )}

            {mode === 'lockfile' && (
              <Alert variant="info" title="Supported lockfile subsets">
                Supported subsets: npm package-lock v1–3, Yarn Classic/Berry, pnpm 6/9, and Python Pipfile.lock, Poetry, or uv. Requirements files and manifests can be scanned separately or together. This is not a full package-manager resolver: unsupported formats, missing edges, and conditional dependencies are reported as partial. Packages are never downloaded or installed.
              </Alert>
            )}
          </div>

          {/* Right Configuration & Execute Dock */}
          <div className="lg:col-span-4 space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/55 p-4 sm:p-5">
            <div className="space-y-1 border-b border-[var(--border-subtle)] pb-3">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent-primary)]">
                Studio Inspector
              </p>
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Verification Strategy & Run
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <label htmlFor="adv-strategy" className="block text-xs font-semibold text-[var(--text-primary)]">
                  Verification strategy
                </label>
                <InfoTooltip label="Hybrid AI Analysis checks registries, exact OSV advisories, rules, and experimental naming ML. Security Verification checks registries + OSV advisories only. Registry Verification checks existence only.">
                  <button
                    type="button"
                    aria-label="About Verification Strategy"
                    className="text-[var(--text-muted)] hover:text-[var(--accent-primary)] cursor-help"
                  >
                    <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </InfoTooltip>
              </div>
              <NativeSelect
                id="adv-strategy"
                value={strategy}
                onChange={(event) => setStrategy(event.target.value)}
              >
                <option value="hybrid">Hybrid AI Analysis (Recommended)</option>
                <option value="registry_osv">Security Verification</option>
                <option value="registry_only">Registry Verification</option>
              </NativeSelect>
              <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                {(STRATEGY_META[strategy] || STRATEGY_META.hybrid).label}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/75 p-3 text-[11px] leading-relaxed text-[var(--text-secondary)] space-y-1">
              <p className="font-semibold text-[var(--text-primary)]">Static Verification Guarantees</p>
              <p>• Files stay in bounded memory and are never executed.</p>
              <p>• Declarations with unknown exact versions remain marked Needs Review — Version Unknown.</p>
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={pending}>
              <Play className="h-4 w-4" />
              {pending ? 'Scanning project…' : 'Scan project'}
            </Button>

            {error && (
              <Alert variant="error" title="Project scan could not complete">
                {error}
              </Alert>
            )}

            {pending && (
              <p role="status" className="rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--accent-soft)] px-4 py-3 text-xs text-[var(--text-primary)]">
                {background
                  ? 'Validating and queuing this project. Track progress and cancel from the dashboard.'
                  : 'Inspecting static files and checking bounded dependency evidence. No source is executed. This synchronous scan cannot currently be cancelled server-side.'}
              </p>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
