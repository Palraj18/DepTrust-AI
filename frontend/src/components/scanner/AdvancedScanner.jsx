import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Code2, FileArchive, FileCode2, FolderUp, GitBranch, Lock, Play, Sparkles } from 'lucide-react';
import { apiRequest } from '@/api/client';
import { useScanSession } from '@/hooks/useScanSession';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { CodeEditorSurface, Input, NativeSelect } from '@/components/ui/Input';
import { cn } from '@/utils/cn';

const SOURCE_EXAMPLES = {
  python: {
    path: 'app.py',
    content: 'import requests\nfrom PIL import Image\nimport os\nfrom .helpers import process\n',
  },
  javascript: {
    path: 'app.js',
    content: "import axios from 'axios';\nimport React from 'react';\nconst client = axios.create();\n",
  },
  typescript: {
    path: 'app.ts',
    content: "import type { AxiosResponse } from 'axios';\nimport { z } from 'zod';\nconst response: AxiosResponse = {} as AxiosResponse;\n",
  },
};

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
  const [files, setFiles] = useState([]);
  const [url, setUrl] = useState('');
  const [ref, setRef] = useState('');
  const [strategy, setStrategy] = useState('hybrid');
  const [aliases, setAliases] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const submitting = useRef(false);
  const { addScanReport } = useScanSession();
  const queries = useQueryClient();
  const { user } = useAuth();

  const selectMode = (next) => {
    setMode(next);
    setFiles([]);
    setError('');
    if (next === 'manifest') {
      setPath('pyproject.toml');
      setContent('');
    }
    if (next === 'lockfile') {
      setPath('package-lock.json');
      setContent('');
    }
    if (next === 'source') {
      setPath('app.py');
    }
  };

  const loadSourceExample = () => {
    const extension = path.split('.').pop()?.toLowerCase();
    const selected =
      language === 'auto'
        ? ['ts', 'tsx', 'mts', 'cts'].includes(extension)
          ? 'typescript'
          : ['js', 'jsx', 'mjs', 'cjs'].includes(extension)
          ? 'javascript'
          : 'python'
        : language;
    const example = SOURCE_EXAMPLES[selected];
    setPath(example.path);
    setLanguage(selected);
    setContent(example.content);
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

            {['source', 'manifest', 'lockfile'].includes(mode) && (
              <div className="space-y-4">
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
                    {mode === 'source' && (
                      <Button type="button" variant="outline" size="sm" onClick={loadSourceExample}>
                        <Sparkles className="h-3.5 w-3.5" />
                        Load source example
                      </Button>
                    )}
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
                      Select Python, JavaScript or TypeScript below (or use the file extension), then load a matching example.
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
                  setFiles(Array.from(event.dataTransfer.files));
                }}
              >
                <label className="block space-y-2 text-xs font-semibold text-[var(--text-primary)]">
                  <span>{mode === 'zip' ? 'Project ZIP file' : 'Source, manifest or lockfiles'}</span>
                  <input
                    type="file"
                    multiple={mode === 'files'}
                    accept={
                      mode === 'zip'
                        ? '.zip'
                        : '.js,.jsx,.mjs,.cjs,.ts,.tsx,.mts,.cts,.py,.json,.txt,.toml,.lock,.yaml,Pipfile'
                    }
                    onChange={(event) => setFiles(Array.from(event.target.files || []))}
                    className="block max-w-full cursor-pointer text-xs font-normal text-[var(--text-secondary)] file:mr-3 file:rounded-xl file:border file:border-[var(--border-strong)] file:bg-[var(--bg-surface)] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[var(--text-primary)]"
                  />
                </label>
                <p className="mt-2 break-words text-xs text-[var(--text-secondary)]">
                  {files.length
                    ? files.map((file) => `${file.name} (${Math.ceil(file.size / 1024)} KiB)`).join(', ')
                    : 'Choose files or drag them here. ZIP: 4 MiB compressed, 8 MiB expanded. Up to 100 supported files, 256 KiB each.'}
                </p>
              </div>
            )}

            {mode === 'github' && (
              <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/45 p-4">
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
                      onChange={(event) => setUrl(event.target.value)}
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
                  Public repositories only. The scan records a commit SHA; rate limits or large/truncated trees produce explicit partial coverage.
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
              <label htmlFor="adv-strategy" className="block text-xs font-semibold text-[var(--text-primary)]">
                Verification strategy
              </label>
              <NativeSelect
                id="adv-strategy"
                value={strategy}
                onChange={(event) => setStrategy(event.target.value)}
              >
                <option value="hybrid">Evidence + rules + experimental naming</option>
                <option value="registry_osv">Registry + exact-version advisories</option>
                <option value="registry_only">Registry only</option>
              </NativeSelect>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/75 p-3 text-[11px] leading-relaxed text-[var(--text-secondary)] space-y-1">
              <p className="font-semibold text-[var(--text-primary)]">Static Verification Guarantees</p>
              <p>• Files stay in bounded memory and are never executed.</p>
              <p>• Unresolved ranges remain marked Needs Review.</p>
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
