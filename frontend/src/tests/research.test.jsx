import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ResearchAnalyticsPage } from '@/pages/ResearchAnalyticsPage';
import { fetchResearchSummary } from '@/api/research';
import audit from '../../../research/results/dataset_audit.json';
import registry from '../../../research/results/registry_revalidation.json';
import study from '../../../research/results/advisory_evaluation.json';
import controls from '../../../research/results/controlled_evaluation.json';
import extra from '../../../research/results/supplementary_audit.json';

vi.mock('@/components/results/ModelDashboard', () => ({ ModelDashboard: () => <p>Experimental naming model</p> }));
vi.mock('@/api/research', () => ({ fetchResearchSummary: vi.fn() }));
vi.mock('@/components/charts/ResearchStudyCharts', () => ({ default: ({ data, valueLabel }) => <div role="img" aria-label={valueLabel}>{data.map((row) => <span key={row.name}>{row.name}: {row.value}</span>)}</div> }));
function mount() {
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={queries}><ResearchAnalyticsPage /></QueryClientProvider>);
}
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('renders recorded research with scoped results and an explicit unavailable ML state', async () => {
  fetchResearchSummary.mockResolvedValue({ availability: 'available', dataset: audit, registry_study: registry, advisory_study: study, controls, supplementary: extra });
  mount();
  await screen.findByRole('heading', { name: 'Research & evidence' });
  expect(screen.getByText('Historical hallucination classifier remains unavailable')).toBeInTheDocument();
  expect(screen.getByText(/36 of 36 controlled checks/)).toBeInTheDocument();
  expect(screen.getByText(/16 correlated boundary cases/)).toBeInTheDocument();
  expect(screen.getByText(/Historical hallucination prediction remains unavailable/)).toBeInTheDocument();
  expect(await screen.findByText('Reported missing: 117')).toBeInTheDocument();
  expect(screen.queryByText('Pending Evaluation')).not.toBeInTheDocument();
});
it('shows honest absence when no generated artifacts are available', async () => {
  fetchResearchSummary.mockResolvedValue({ availability: 'unavailable' }); mount();
  await screen.findByText('Research not yet available');
  expect(screen.queryByText('100.0%')).not.toBeInTheDocument();
});
it('offers retry after a failed research request', async () => {
  fetchResearchSummary.mockRejectedValue(new Error('Connection unavailable')); mount();
  await screen.findByText('Research results unavailable');
  expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  expect(screen.queryByText('100.0%')).not.toBeInTheDocument();
});
