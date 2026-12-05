import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/api/client';
import { useScanSession } from '@/hooks/useScanSession';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';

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
export function AdvancedScanner({ onSuccessReport, background = false }) {
  const [mode, setMode] = useState('source'); const [name, setName] = useState(''); const [path, setPath] = useState('app.py'); const [content, setContent] = useState(''); const [language, setLanguage] = useState('auto'); const [files, setFiles] = useState([]); const [url, setUrl] = useState(''); const [ref, setRef] = useState(''); const [strategy, setStrategy] = useState('hybrid'); const [aliases, setAliases] = useState(''); const [pending, setPending] = useState(false); const [error, setError] = useState(''); const [dragging, setDragging] = useState(false); const submitting = useRef(false);
  const { addScanReport } = useScanSession(); const queries = useQueryClient(); const { user } = useAuth();
  const loadSourceExample = () => {
    const extension = path.split('.').pop()?.toLowerCase();
    const selected = language === 'auto'
      ? ['ts', 'tsx', 'mts', 'cts'].includes(extension) ? 'typescript'
        : ['js', 'jsx', 'mjs', 'cjs'].includes(extension) ? 'javascript'
          : 'python'
      : language;
    const example = SOURCE_EXAMPLES[selected];
    setPath(example.path);
    setLanguage(selected);
    setContent(example.content);
  };
  const submit = async (event) => {
    event.preventDefault(); if (submitting.current) return; submitting.current = true; setError(''); setPending(true);
    try {
      let result;
      const options = { scan_name: name.trim() || undefined, strategy };
      if (mode === 'github') result = await apiRequest(background ? '/api/v1/jobs/github' : '/api/v1/project/github', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...options, url, ref: ref || null }), timeoutMs: 180000 });
      else if (mode === 'source' || mode === 'manifest' || mode === 'lockfile') result = await apiRequest(background ? '/api/v1/jobs/project' : '/api/v1/project/files', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...options, mode, aliases: aliases.split(',').map((x) => x.trim()).filter(Boolean), files: [{ path, content, language: mode === 'source' ? language : 'auto' }] }), timeoutMs: 180000 });
      else {
        if (!files.length) throw new Error('Choose supported files or a single project ZIP.');
        const body = new FormData(); files.forEach((file) => body.append('files', file)); body.append('strategy', strategy); if (options.scan_name) body.append('scan_name', options.scan_name); body.append('language', language);
        result = await apiRequest(background ? '/api/v1/jobs/uploads' : '/api/v1/project/uploads', { method: 'POST', body, timeoutMs: 180000 });
      }
      if (background) { queries.invalidateQueries({ queryKey: ['jobs', user?.id] }); onSuccessReport({ ...result.data, job_id: result.data.id }); return; }
      addScanReport(result.data); queries.invalidateQueries({ queryKey: ['history', user?.id] }); queries.invalidateQueries({ queryKey: ['dashboard', user?.id] }); onSuccessReport(result.data);
    } catch (failure) { setError(failure.message); } finally { submitting.current = false; setPending(false); }
  };
  const field = 'block w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm';
  return <Card id="advanced-scanner"><CardHeader><CardTitle>Source code & project scans</CardTitle><p className="text-sm text-[var(--text-secondary)]">Static analysis only. Files are not run or installed. Only dependency identifiers and versions go to registry/advisory services.</p></CardHeader><CardContent><form onSubmit={submit} className="space-y-4">
    <div className="grid gap-4 sm:grid-cols-2"><label className="space-y-2 text-sm">Advanced scan mode<select className={field} value={mode} onChange={(event) => { const next = event.target.value; setMode(next); setFiles([]); setError(''); if (next === 'manifest') { setPath('pyproject.toml'); setContent(''); } if (next === 'lockfile') { setPath('package-lock.json'); setContent(''); } if (next === 'source') setPath('app.py'); }}><option value="source">Source Code Scan — paste</option><option value="manifest">Manifest Scan — TOML / Pipfile</option><option value="lockfile">Lockfile Scan — paste</option><option value="files">Individual / Multiple File Scan</option><option value="zip">Project ZIP Scan</option><option value="github">GitHub Repository Scan</option></select></label><label className="space-y-2 text-sm">Project name (optional)<input className={field} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></label></div>
    {['source', 'manifest', 'lockfile'].includes(mode) && <><label className="block space-y-2 text-sm">File path<input required className={field} maxLength={240} value={path} onChange={(event) => setPath(event.target.value)} /></label><label className="block space-y-2 text-sm">{mode === 'source' ? 'Source code' : 'Manifest or lockfile content'}<textarea required className={`${field} min-h-52 font-mono text-xs`} maxLength={262144} value={content} onChange={(event) => setContent(event.target.value)} spellCheck={false} /></label>{mode === 'source' && <><p className="text-xs text-[var(--text-secondary)]">Select Python, JavaScript or TypeScript above, then load a matching example.</p><Button type="button" variant="outline" onClick={loadSourceExample}>Load source example</Button></>}</>}
    {['source', 'files'].includes(mode) && <div className="grid gap-4 sm:grid-cols-2"><label className="space-y-2 text-sm">Language<select className={field} value={language} onChange={(event) => setLanguage(event.target.value)}><option value="auto">Detect from file extension</option><option value="python">Python</option><option value="javascript">JavaScript / JSX</option><option value="typescript">TypeScript / TSX</option></select></label>{mode === 'source' && <label className="space-y-2 text-sm">Local alias prefixes (comma-separated)<input className={field} maxLength={1000} placeholder="@/, ~components/" value={aliases} onChange={(event) => setAliases(event.target.value)} /></label>}</div>}
    {['files', 'zip'].includes(mode) && <div className={`rounded-xl border border-dashed p-5 ${dragging ? 'border-[var(--accent-primary)]' : 'border-[var(--border-strong)]'}`} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); setFiles(Array.from(event.dataTransfer.files)); }}><label className="block space-y-2 text-sm">{mode === 'zip' ? 'Project ZIP file' : 'Source, manifest or lockfiles'}<input type="file" multiple={mode === 'files'} accept={mode === 'zip' ? '.zip' : '.js,.jsx,.mjs,.cjs,.ts,.tsx,.mts,.cts,.py,.json,.txt,.toml,.lock,.yaml,Pipfile'} onChange={(event) => setFiles(Array.from(event.target.files || []))} className="block max-w-full text-xs" /></label><p className="mt-2 break-words text-xs text-[var(--text-secondary)]">{files.length ? files.map((file) => `${file.name} (${Math.ceil(file.size / 1024)} KiB)`).join(', ') : 'Choose files or drag them here. ZIP: 4 MiB compressed, 8 MiB expanded. Up to100 supported files, 256 KiB each.'}</p></div>}
    {mode === 'github' && <><label className="block space-y-2 text-sm">Public GitHub repository URL<input required type="url" pattern="https://github\.com/[^/]+/[^/?#]+/?" className={field} placeholder="https://github.com/pypa/sampleproject" value={url} onChange={(event) => setUrl(event.target.value)} /></label><label className="block space-y-2 text-sm">Branch or tag (optional)<input className={field} maxLength={100} value={ref} onChange={(event) => setRef(event.target.value)} /></label><p className="text-xs text-[var(--text-secondary)]">Public repositories only. The scan records a commit SHA; rate limits or large/truncated trees produce explicit partial coverage.</p></>}
    {mode === 'lockfile' && <p className="text-xs text-[var(--text-secondary)]">Supported subsets: npm package-lock v1–3, Yarn Classic/Berry, pnpm 6/9, and Python Pipfile.lock, Poetry, or uv. Requirements files and manifests can be scanned separately or together. This is not a full package-manager resolver: unsupported formats, missing edges, and conditional dependencies are reported as partial. Packages are never downloaded or installed.</p>}
    <label className="block space-y-2 text-sm">Verification strategy<select className={field} value={strategy} onChange={(event) => setStrategy(event.target.value)}><option value="hybrid">Evidence + rules + experimental naming</option><option value="registry_osv">Registry + exact-version advisories</option><option value="registry_only">Registry only</option></select></label>
    {error && <Alert variant="error" title="Project scan could not complete">{error}</Alert>}{pending && <p role="status" className="text-sm">{background ? 'Validating and queuing this project. Track progress and cancel from the dashboard.' : 'Inspecting static files and checking bounded dependency evidence. No source is executed. This synchronous scan cannot currently be cancelled server-side.'}</p>}
    <Button type="submit" disabled={pending}>{pending ? 'Scanning project…' : 'Scan project'}</Button>
  </form></CardContent></Card>;
}
