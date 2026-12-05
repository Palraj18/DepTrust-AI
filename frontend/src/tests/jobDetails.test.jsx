import { cleanup, render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiRequest } from '@/api/client';
import { watchJob } from '@/api/jobs';
import { JobManagement } from '@/components/jobs/JobManagement';

vi.mock('@/api/client', () => ({ apiRequest: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'owner' } }) }));
vi.mock('@/api/jobs', async (original) => ({ ...await original(), watchJob: vi.fn(async () => {}) }));

const id = '11111111-1111-4111-8111-111111111111';
const row = (state) => ({ id, state, kind: 'explain', stage: state === 'running' ? 'shap_explanation' : state, attempts: 2, processed: 1, total: 1, version: 7, source_report_id: 'original-report', created_at: '2026-12-05T01:00:00Z', updated_at: '2026-12-05T01:00:10Z', started_at: '2026-12-05T01:00:01Z', completed_at: ['completed', 'failed', 'cancelled'].includes(state) ? '2026-12-05T01:00:10Z' : null });
const clients = [];
afterEach(() => { cleanup(); clients.splice(0).forEach((client) => client.clear()); vi.resetAllMocks(); });

function mount(state, path = '/dashboard', { missingFromList = false, error = null } = {}) {
  const job = row(state);
  apiRequest.mockImplementation(async (url) => {
    if (url.endsWith('capabilities')) return { data: { jobs_enabled: true } };
    if (url.endsWith('/access')) return { data: { role: 'user' } };
    if (url.endsWith('/health')) return { data: { worker_available: true } };
    if (url.endsWith('/result')) return { data: { assessment: { available: true, state: 'uncertain', model_version: 'synthetic-naming-v1', name: 'react', synthetic_variant_probability: .6, threshold: .5, abstention_half_width: .1, shap: { scale: 'synthetic-positive probability', base_value: .5, model_output: .6, additivity_error: 0, contributions: Array.from({ length: 19 }, (_, index) => ({ feature: `feature_${index}`, value: index, contribution: index === 0 ? .1 : 0 })) } } } };
    if (url.endsWith('/' + id)) { if (error) throw error; return { data: job }; }
    return { data: { items: missingFromList ? [] : [job] } };
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); clients.push(client);
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><JobManagement /></MemoryRouter></QueryClientProvider>);
}

for (const state of ['queued', 'running', 'completed', 'failed', 'cancelled']) {
  it(`Track progress opens and focuses visible details for ${state}`, async () => {
    mount(state);
    await userEvent.click(await screen.findByRole('button', { name: 'Track progress' }));
    const panel = await screen.findByRole('region', { name: 'Job details' });
    await within(panel).findByText('Execution attempts');
    expect(within(panel).getByText('2 of 3; 1 retries attempted')).toBeInTheDocument();
    expect(within(panel).getByText(/Status:/)).toHaveTextContent(state);
    await waitFor(() => expect(panel).toHaveFocus());
    if (['completed', 'failed', 'cancelled'].includes(state)) expect(watchJob).not.toHaveBeenCalled();
    await userEvent.click(within(panel).getByRole('button', { name: 'Close job details' }));
    expect(screen.queryByRole('region', { name: 'Job details' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Track progress' }));
    expect(await screen.findByRole('region', { name: 'Job details' })).toBeInTheDocument();
  });
}

it('loads a deep-linked job independently of the latest list and its filters', async () => {
  mount('completed', `/dashboard?job=${id}`, { missingFromList: true });
  const panel = await screen.findByRole('region', { name: 'Job details' });
  expect(await within(panel).findByText('Execution attempts')).toBeInTheDocument();
  await userEvent.selectOptions(screen.getByLabelText('Job status filter'), 'failed');
  expect(within(panel).getByText(/Processing completed successfully/)).toBeInTheDocument();
  expect(apiRequest).toHaveBeenCalledWith(`/api/v1/jobs/${id}`);
});

it('opens the private interactive SHAP result and retains a separate JSON action', async () => {
  mount('completed');
  const buttons = await screen.findAllByRole('button', { name: 'View SHAP Explanation' });
  await userEvent.click(buttons[0]);
  const explanation = await screen.findByRole('region', { name: 'SHAP explanation' });
  expect(within(explanation).getByText(/19 feature contributions/)).toBeInTheDocument();
  expect(within(explanation).getByText('Baseline score')).toBeInTheDocument();
  expect(within(explanation).getByText('Final model score')).toBeInTheDocument();
  expect(within(explanation).getByText(/model abstains/)).toBeInTheDocument();
  await userEvent.selectOptions(await within(explanation).findByLabelText('Visible SHAP factors'), '19');
  expect(within(explanation).getAllByRole('button')).toHaveLength(19);
  await userEvent.click(within(explanation).getAllByRole('button')[0]);
  expect(within(explanation).getByRole('status')).toHaveTextContent(/not malicious intent/);
  expect(screen.getByRole('button', { name: 'Download explanation JSON' })).toBeInTheDocument();
});

it('shows denied/missing detail errors without manufacturing a job result', async () => {
  mount('completed', `/dashboard?job=${id}`, { missingFromList: true, error: Object.assign(new Error('Job not found'), { status: 404 }) });
  expect(await screen.findByText('Job not found')).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'SHAP explanation' })).not.toBeInTheDocument();
});
