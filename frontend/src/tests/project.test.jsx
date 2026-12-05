import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AdvancedScanner } from '@/components/scanner/AdvancedScanner';
import DependencyGraph from '@/components/results/DependencyGraph';
import { ScanComparison } from '@/components/results/ScanComparison';
import { apiRequest } from '@/api/client';

vi.mock('@/hooks/useTheme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }));
vi.mock('@/api/client', () => ({ apiRequest: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'owner' } }) }));
vi.mock('@/hooks/useScanSession', () => ({ useScanSession: () => ({ addScanReport: vi.fn() }) }));
// Canvas geometry is verified in Edge; here test actual filtering and accessible table logic.
vi.mock('@xyflow/react', () => ({ ReactFlow: ({ children }) => <div>{children}</div>, Background: () => null, Controls: () => null, Position: { Right: 'right', Left: 'left' } }));
afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());
function scanner(onSuccessReport = vi.fn()) { render(<QueryClientProvider client={new QueryClient()}><AdvancedScanner onSuccessReport={onSuccessReport} /></QueryClientProvider>);return onSuccessReport; }

it('submits source, manual language and aliases through the shared authenticated API', async () => {
  const done=scanner();apiRequest.mockResolvedValue({ data: { scan_id: 'saved' } });
  await userEvent.click(screen.getByRole('button', { name: 'Load source example' }));
  await userEvent.selectOptions(screen.getByLabelText('Language'), 'python');await userEvent.type(screen.getByLabelText(/Local alias prefixes/), '@/, ~/');
  await userEvent.click(screen.getByRole('button', { name: 'Scan project' }));
  await waitFor(() => expect(done).toHaveBeenCalled());
  const [url, options]=apiRequest.mock.calls[0];expect(url).toBe('/api/v1/project/files');
  expect(JSON.parse(options.body)).toMatchObject({ mode: 'source', aliases: ['@/', '~/'], files: [{ path: 'app.py', language: 'python', content: expect.stringContaining('from PIL') }] });
});

it.each([
  ['python', 'app.py', 'from PIL'],
  ['javascript', 'app.js', "from 'axios'"],
  ['typescript', 'app.ts', "import type { AxiosResponse }"],
])('loads a matching %s source example', async (language, path, source) => {
  scanner();
  await userEvent.selectOptions(screen.getByLabelText('Language'), language);
  await userEvent.click(screen.getByRole('button', { name: 'Load source example' }));
  expect(screen.getByLabelText('File path')).toHaveValue(path);
  expect(screen.getByLabelText('Source code').value).toContain(source);
});

it('retains the source and displays a failed upstream request without inventing a report', async () => {
  const done=scanner();apiRequest.mockRejectedValue(new Error('Bounded parser deadline reached'));
  await userEvent.click(screen.getByText('Load source example'));await userEvent.click(screen.getByText('Scan project'));
  await screen.findByText('Bounded parser deadline reached');expect(done).not.toHaveBeenCalled();expect(screen.getByLabelText('Source code').value).toContain('import requests');
});

it('uploads individual source files with multipart fields and no manually set content type', async () => {
  scanner();apiRequest.mockResolvedValue({ data: {} });await userEvent.selectOptions(screen.getByLabelText('Advanced scan mode'), 'files');
  await userEvent.upload(screen.getByLabelText('Source, manifest or lockfiles'),new File(['require("zod")'],'app.cjs',{ type:'text/plain' }));
  await userEvent.click(screen.getByText('Scan project'));await waitFor(() => expect(apiRequest).toHaveBeenCalled());
  const [url,options]=apiRequest.mock.calls[0];expect(url).toBe('/api/v1/project/uploads');expect(options.body.get('files').name).toBe('app.cjs');expect(options.headers).toBeUndefined();
});

const graph={ nodes: [{ id:'root',name:'Project',kind:'project',depth:0,path:['root'] },{ id:'a',name:'parent',kind:'package',ecosystem:'npm',version:'1.0.0',depth:1,path:['root','a'],security_state:'no_known_matches' },{ id:'b',name:'child',kind:'package',ecosystem:'npm',version:'1.0.0',depth:2,path:['root','a','b'],security_state:'vulnerable' }],edges:[{source:'root',target:'a',relation:'declared'},{source:'a',target:'b',relation:'lock_dependency'}] };
it('searches the actual inventory and keeps ancestors as path context', async () => {
  render(<DependencyGraph graph={graph} />);await userEvent.type(screen.getByLabelText('Search graph'), 'child');
  expect(screen.getByRole('button',{name:'Inspect parent'})).toBeInTheDocument();expect(screen.getByRole('button',{name:'Inspect child'})).toBeInTheDocument();
  await userEvent.clear(screen.getByLabelText('Search graph'));await userEvent.type(screen.getByLabelText('Search graph'), 'absent');expect(screen.queryByRole('button',{name:'Inspect child'})).not.toBeInTheDocument();
});
it('collapses only evidenced descendants and expands the selected branch', async () => {
  const selected=vi.fn();render(<DependencyGraph graph={graph} onSelect={selected} />);
  await userEvent.click(screen.getByRole('button',{name:'Inspect parent'}));expect(selected).toHaveBeenCalledWith(graph.nodes[1]);
  await userEvent.click(screen.getByText('Collapse selected branch'));expect(screen.queryByRole('button',{name:'Inspect child'})).not.toBeInTheDocument();
  await userEvent.click(screen.getByText('Expand selected branch'));expect(screen.getByRole('button',{name:'Inspect child'})).toBeInTheDocument();
});
it('does not enable comparisons before exactly two reports are selected', () => {
  render(<ScanComparison ids={['one']} clear={vi.fn()} />);expect(screen.getByRole('button',{name:'Compare selected scans (1/2)'})).toBeDisabled();
});
it('renders returned evidence differences without claiming a vulnerability was fixed', async () => {
  apiRequest.mockResolvedValue({data:{ before_time:'earlier',after_time:'later',added:[],removed:[],updated:[],evidence_changes:[{name:'child',ecosystem:'npm',new_advisory_matches:['SYNTHETIC-TEST']}],graph_edges_added:[],graph_edges_removed:[],limitations:['Registry observations can change independently of source code.'] }});
  render(<ScanComparison ids={['one','two']} clear={vi.fn()} />);await userEvent.click(screen.getByText('Compare selected scans (2/2)'));
  await screen.findByText(/new matching advisories: SYNTHETIC-TEST/);expect(JSON.parse(apiRequest.mock.calls[0][1].body)).toEqual({before:'one',after:'two'});
});
