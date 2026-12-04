import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AdvancedModelDashboard } from '@/components/results/AdvancedModelDashboard';
import { apiRequest } from '@/api/client';
import evaluation from '../../../research/phase6_1/evaluation.json';
import dataset_audit from '../../../research/phase6_1/dataset_audit.json';
import ablation from '../../../research/phase6_1/ablation.json';
import calibration from '../../../research/phase6_1/calibration.json';
import learning_curve from '../../../research/phase6_1/learning_curve.json';
import ensembles from '../../../research/phase6_1/ensembles.json';
import promotion from '../../../research/phase6_1/promotion.json';
import shap_global from '../../../research/phase6_1/shap_global.json';
import model_metadata from '../../../research/phase6_1/model_metadata.json';
import local from '../../../research/phase6_1/shap_local_example.json';

vi.mock('@/api/client', () => ({ apiRequest: vi.fn() }));
vi.mock('@/components/charts/ResearchStudyCharts', () => ({ default: () => <div>Actual importance chart</div> }));
vi.mock('@/components/charts/AdvancedStudyCharts', () => ({ default: () => <div>Actual curve data</div> }));
const study = { evaluation, dataset_audit, ablation, calibration, learning_curve, ensembles, promotion, shap_global, model_metadata };
function mount() { const query = new QueryClient({ defaultOptions: { queries: { retry: false } } }); render(<QueryClientProvider client={query}><AdvancedModelDashboard /></QueryClientProvider>); }
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('shows actual improvements and failed promotion without calling candidate active', async () => {
  apiRequest.mockResolvedValue({ data: study }); mount();
  await screen.findByText('Phase 6.1 optimization study');
  expect(screen.getByText(/Phase 6 remains the active scan model/)).toBeInTheDocument();
  expect(screen.getByRole('navigation', { name: 'Research sections' })).toBeInTheDocument();
  expect(screen.getByText('6,597 samples', { exact: false })).toBeInTheDocument();
  expect(screen.getByText(/unseen-generator behavior fails/)).toBeInTheDocument();
});

it('renders genuine candidate calibration and log-odds SHAP through the preview', async () => {
  apiRequest.mockImplementation(async (path) => ({ data: path.endsWith('/study') ? study : { schema_version: 1, model_version: model_metadata.model_version, algorithm: model_metadata.algorithm, calibrated: true, state: 'uncertain', synthetic_variant_probability: local.final_probability, shap: local } }));
  mount(); await screen.findByText('Phase 6.1 optimization study');
  await userEvent.click(screen.getByRole('button', { name: 'Explain candidate' }));
  await screen.findByText('Naming assessment is uncertain');
  await userEvent.click(screen.getByText('Why did the naming model produce this output?'));
  expect(await screen.findByText(/applying sigmoid gives/)).toBeInTheDocument();
  expect(screen.getByText(/separately calibrated/)).toBeInTheDocument();
  expect(apiRequest).toHaveBeenCalledWith('/api/v1/ml/candidate/explain', expect.objectContaining({ method: 'POST' }));
});

it('handles missing study artifacts without inventing optimization metrics', async () => {
  apiRequest.mockResolvedValue({ data: {} }); mount();
  await screen.findByText('Optimization study unavailable');
  expect(screen.queryByText('Phase 6.1 optimization study')).not.toBeInTheDocument();
});
