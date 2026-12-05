import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import data from '../../../research/phase9/summary.json';
import { apiRequest } from '@/api/client';
import { Phase9Research } from '@/components/results/Phase9Research';

vi.mock('@/api/client', () => ({ apiRequest: vi.fn() }));
vi.mock('@/components/charts/ShapWaterfall', () => ({ default: ({ explanation }) => <div>{explanation.contributions.length} real contributions</div> }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
function mount() { render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Phase9Research /></QueryClientProvider>); }
it('keeps the research target separate and opens the complete calibrated SHAP artifact', async () => {
  apiRequest.mockResolvedValue({ data }); mount();
  await screen.findByText(/Research model remains separate from scans/);
  expect(screen.getByText(/3,330 package versions/)).toBeInTheDocument();
  expect(screen.getByText(/58 naming families/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'View research SHAP explanation' }));
  expect(await screen.findByText('46 real contributions')).toBeInTheDocument();
  expect(screen.getByText(/not your private scan or a safety verdict/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Hide research SHAP explanation' }));
  expect(screen.queryByText('46 real contributions')).not.toBeInTheDocument();
});
it('shows a retryable error instead of invented metrics', async () => { apiRequest.mockRejectedValue(new Error('Research unavailable')); mount(); await screen.findByText('Research unavailable'); expect(screen.getByRole('button', { name: 'Reload research' })).toBeInTheDocument(); });
it('shows no fabricated model when aggregates are absent', async () => { apiRequest.mockResolvedValue({ data: { available: false } }); const { container } = render(<QueryClientProvider client={new QueryClient()}><Phase9Research /></QueryClientProvider>); await screen.findByRole('status'); await vi.waitFor(() => expect(container).toBeEmptyDOMElement()); });
