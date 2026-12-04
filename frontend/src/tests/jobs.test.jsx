import { ReadableStream } from 'node:stream/web';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiRequest } from '@/api/client';
import { watchJob, jobLabel } from '@/api/jobs';
import { JobManagement } from '@/components/jobs/JobManagement';
import { ArtifactJobs } from '@/components/jobs/ArtifactJobs';
import { AdminPage } from '@/pages/AdminPage';

vi.mock('@/api/client', () => ({ apiRequest: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'fixture-owner' } }) }));
afterEach(() => { cleanup(); vi.resetAllMocks(); });
function mount(component) {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><MemoryRouter>{component}</MemoryRouter></QueryClientProvider>);
}
function stream(text) { return new ReadableStream({ start(controller) { controller.enqueue(new TextEncoder().encode(text)); controller.close(); } }); }

it('reads authenticated fetch progress and stops on terminal state without token URLs', async () => {
  const onState = vi.fn(); const connection = vi.fn();
  apiRequest.mockResolvedValue({ data: stream('id: 3\nevent: state\ndata: {"version":3,"state":"completed"}\n\n') });
  await watchJob('11111111-1111-4111-8111-111111111111', new AbortController().signal, onState, connection);
  expect(onState).toHaveBeenCalledWith({ version: 3, state: 'completed' });
  expect(connection).toHaveBeenCalledWith('live');
  expect(apiRequest.mock.calls[0][0]).not.toContain('?');
  expect(apiRequest.mock.calls[0][1].responseType).toBe('stream');
});

it('switches to polling after a stream failure and respects cancellation', async () => {
  const controller = new AbortController(); const fallback = vi.fn(() => controller.abort());
  apiRequest.mockRejectedValue(new Error('offline'));
  await watchJob('fixture', controller.signal, vi.fn(), fallback);
  expect(fallback).toHaveBeenCalledWith('polling');
  expect(apiRequest).toHaveBeenCalledTimes(1);
});

it('rejects oversized progress instead of parsing unbounded data', async () => {
  const controller = new AbortController(); const onState = vi.fn();
  apiRequest.mockResolvedValue({ data: stream('x'.repeat(65537)) });
  await watchJob('fixture', controller.signal, onState, () => controller.abort());
  expect(onState).not.toHaveBeenCalled();
});

it('standard roles cannot fetch admin operational data', async () => {
  apiRequest.mockResolvedValue({ data: { role: 'user' } });
  mount(<AdminPage />);
  expect(await screen.findByText('Administrator access required')).toBeInTheDocument();
  expect(apiRequest.mock.calls.some(([url]) => url.startsWith('/api/v1/admin'))).toBe(false);
});

it('shows actual queued stages, filters and owner cancellation without invented percentage', async () => {
  const row = { id: '11111111-1111-4111-8111-111111111111', state: 'queued', kind: 'manual', stage: 'queued', attempts: 0, total: null, created_at: new Date().toISOString(), scan_name: 'Private fixture' };
  apiRequest.mockImplementation(async (url) => ({ data: url.endsWith('capabilities') ? { jobs_enabled: true } : url.endsWith('/access') ? { role: 'user' } : url.endsWith('/health') ? { worker_available: true } : url.endsWith('/cancel') ? { ...row, state: 'cancelled' } : { items: [row] } }));
  mount(<JobManagement />);
  expect(await screen.findByText('Private fixture')).toBeInTheDocument();
  expect(screen.queryByText(/\d+%/)).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Administration' })).not.toBeInTheDocument();
  await userEvent.selectOptions(screen.getByLabelText('Job status filter'), 'failed');
  expect(screen.queryByText('Private fixture')).not.toBeInTheDocument();
  await userEvent.selectOptions(screen.getByLabelText('Job status filter'), 'queued');
  await userEvent.click(screen.getByRole('button', { name: 'Request cancellation' }));
  await waitFor(() => expect(apiRequest).toHaveBeenCalledWith(`/api/v1/jobs/${row.id}/cancel`, { method: 'POST' }));
});

it('queues background SHAP by owned report and result index only', async () => {
  apiRequest.mockImplementation(async (url) => ({ data: url.endsWith('capabilities') ? { jobs_enabled: true } : { id: 'queued-artifact' } }));
  mount(<ArtifactJobs report={{ scan_id: 'owned-report', persistence: { status: 'saved' }, results: [{ dependency: { name: 'react' } }] }} />);
  await userEvent.click(await screen.findByRole('button', { name: 'Queue SHAP explanation' }));
  const call = apiRequest.mock.calls.find(([url]) => url.endsWith('/artifacts/explain'));
  expect(JSON.parse(call[1].body)).toEqual({ report_id: 'owned-report', result_index: 0 });
  expect(call[1].headers['Idempotency-Key']).toMatch(/^[a-f0-9-]{36}$/);
});

it('labels partial and retry states explicitly', () => {
  expect(jobLabel('completed_partial')).toBe('Completed with partial results');
  expect(jobLabel('retrying')).toBe('Retry scheduled');
});
