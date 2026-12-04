import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MLAssessment } from '@/components/results/MLAssessment';
import { ModelDashboard } from '@/components/results/ModelDashboard';
import ShapWaterfall from '@/components/charts/ShapWaterfall';
import { fetchModelOverview } from '@/api/ml';
import local from '../../../research/phase6/shap_local_example.json';
import metadata from '../../../research/phase6/model_metadata.json';
import dataset from '../../../research/phase6/dataset_audit.json';
import evaluation from '../../../research/phase6/evaluation.json';
import importance from '../../../research/phase6/shap_global.json';

vi.mock('@/api/ml', () => ({ fetchModelOverview: vi.fn() }));
vi.mock('@/components/charts/ResearchStudyCharts', () => ({ default: () => <div>Measured global SHAP</div> }));
const explanation = { base_value: local.base_value, model_output: local.model_output, contributions: local.features };
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('renders actual signed contributions and interactive factor details', async () => {
  render(<ShapWaterfall explanation={explanation} />);
  expect(screen.getByText(/generated-variant model output/)).toBeInTheDocument();
  const buttons = screen.getAllByRole('button'); await userEvent.click(buttons[0]);
  expect(screen.getByRole('status')).toHaveTextContent(/not malicious intent/);
  await userEvent.selectOptions(screen.getByLabelText('Visible SHAP factors'), String(local.features.length));
  expect(screen.getAllByRole('button')).toHaveLength(local.features.length);
});
it('does not invent ML in historical reports', () => {
  render(<MLAssessment assessment={null} />);
  expect(screen.getByText(/no stored ML assessment/)).toBeInTheDocument();
});
it('shows unavailability without a fake probability', () => {
  render(<MLAssessment assessment={{ state: 'unavailable', reason: 'Model not configured' }} />);
  expect(screen.getByText('Naming model unavailable')).toBeInTheDocument();
  expect(screen.queryByText(/Generated-variant model output:/)).not.toBeInTheDocument();
});
it('labels uncertainty and the synthetic score scope in a stored report', async () => {
  render(<MLAssessment assessment={{ state: 'uncertain', model_version: metadata.model_version, algorithm: metadata.algorithm, synthetic_variant_probability: local.model_output, shap: { ...explanation, summary: 'Measured factors', limitations: 'Not causal proof' } }} />);
  expect(screen.getByText('Naming assessment is uncertain')).toBeInTheDocument();
  expect(screen.getByText(/not an overall security score/)).toBeInTheDocument();
  await userEvent.click(screen.getByText('Why did the naming model produce this output?'));
  expect(await screen.findByLabelText('Visible SHAP factors')).toBeInTheDocument();
});
it('renders the actual selected-model comparison and dataset counts', async () => {
  fetchModelOverview.mockResolvedValue({ info: { status: { available: true, algorithm: metadata.algorithm, model_version: metadata.model_version }, metadata, dataset }, evaluation, importance });
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={queries}><ModelDashboard /></QueryClientProvider>);
  await screen.findByText('Random Forest (selected)');
  expect(screen.getByText(String(dataset.rows))).toBeInTheDocument();
  expect(screen.getByText(/not a real-world hallucination/)).toBeInTheDocument();
});
