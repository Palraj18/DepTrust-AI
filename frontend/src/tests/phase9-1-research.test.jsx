import { cleanup, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Phase91Research } from '@/components/results/Phase91Research';
import { apiRequest } from '@/api/client';

vi.mock('@/api/client', () => ({ apiRequest: vi.fn() }));
vi.mock('@/components/charts/ShapWaterfall', () => ({
  default: ({ explanation, outputLabel }) => (
    <p>{`SHAP ${explanation.contributions.length} factors: ${outputLabel}`}</p>
  ),
}));

const metrics = {
  n: 201,
  balanced_accuracy: 0.8651,
  precision: 0.92,
  recall: 0.7419,
  false_positive_rate: 0.0118,
};
const study = {
  available: true,
  status: 'research_preview_only',
  target: 'Source-labelled reported-malicious membership versus presumed benign',
  active_model: { model_version: 'synthetic-naming-v1', algorithm: 'Random Forest' },
  dataset: {
    source: 'PyPIguard-Research',
    source_url: 'https://github.com/rahat239/PyPIguard-Research',
    revision: 'af4deace6fac97ab6397d620a3e09e926a76c15a',
    license: 'Repository MIT; no separate processed-CSV license was found.',
    training_rows: 9683,
    training_groups: 2595,
    pypi_holdout: { raw_rows: 400, eligible_rows: 201, excluded_rows: 199 },
    npm_holdout: { raw_rows: 600, eligible_rows: 452 },
    acquired_files: [{ path: 'datasets\\phase9_1\\data.csv', bytes: 42, sha256: 'abc123', license: 'MIT' }],
  },
  pypi: {
    baseline: { n: 201, balanced_accuracy: 0.5161, precision: 1, recall: 0.0323, false_positive_rate: 0 },
    candidates: [
      { model: 'Static Extra Trees', grouped_cv_balanced_accuracy: 0.8227, metrics },
    ],
    selected: { model: 'Static Extra Trees' },
    eligible_rows: 201,
  },
  npm: {
    baseline: { n: 452, balanced_accuracy: 0.5113, precision: 0.4439, recall: 0.9596, false_positive_rate: 0.937 },
    separate_model: { n: 452, balanced_accuracy: 0.5392, precision: 0.4595, recall: 0.9444, false_positive_rate: 0.8661 },
    eligible_rows: 452,
  },
  shap: {
    method: 'Interventional TreeExplainer',
    rows: 24,
    features: 30,
    max_additivity_residual: 5.46e-9,
    repeat_contribution_delta: 0,
    importance: [{ feature: 'has_hex_or_b64_blob', mean_abs: 0.0886 }],
    local: {
      base_value: 0.3619,
      model_output: 0.1012,
      scale: 'reported-malicious source-label probability',
      contributions: [{ feature: 'has_hex_or_b64_blob', value: null, contribution: -0.0685 }],
    },
    limitations: 'Source-cohort model behavior only.',
  },
  limitations: ['Labels are not independently adjudicated.'],
};

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><Phase91Research /></QueryClientProvider>);
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it('shows source provenance, ecosystem metrics, real SHAP scope, and preview-only status', async () => {
  apiRequest.mockResolvedValue({ data: study });
  mount();
  await screen.findByText(/Phase 9\.1: ecosystem-specific research previews/);
  expect(screen.getByText(/Active scan-time model:/)).toHaveTextContent(/synthetic-naming-v1 \(Random Forest\)/);
  expect(screen.getByText(/not activated, are not used in scans/)).toBeInTheDocument();
  expect(screen.getByText(/9,683 prepared training rows in 2,595 groups/)).toBeInTheDocument();
  expect(screen.getByText(/201 eligible of 400 raw rows/)).toBeInTheDocument();
  expect(screen.getByText(/452 eligible of 600 raw rows/)).toBeInTheDocument();
  expect(screen.getByText('Static Extra Trees')).toBeInTheDocument();
  const npmTable = within(screen.getByRole('region', { name: 'npm: same 452-row eligible holdout' }));
  expect(npmTable.getByText('86.6%', { exact: true })).toBeInTheDocument();
  expect(screen.getByText(/24 distinct held-out groups and 30 features/)).toBeInTheDocument();
  expect(await screen.findByText(/SHAP 1 factors/)).toBeInTheDocument();
  expect(screen.getByText(/Labels are not independently adjudicated/)).toBeInTheDocument();
});

it('offers a visible retry for unavailable research', async () => {
  apiRequest.mockRejectedValue(new Error('Research endpoint unavailable'));
  mount();
  expect(await screen.findByText('Research endpoint unavailable')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Reload Phase 9.1 research' })).toBeInTheDocument();
});
it('explains unavailable or malformed research artifacts without hiding the state', async () => {
  apiRequest.mockResolvedValue({ data: { available: false } });
  mount();
  expect(await screen.findByText(/Required research artifacts are missing, malformed, oversized, or inconsistent/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Reload Phase 9.1 research' })).toBeInTheDocument();
});
