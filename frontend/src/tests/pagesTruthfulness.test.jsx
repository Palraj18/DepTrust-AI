import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@/context/ThemeContext';
import { ScanSessionProvider } from '@/context/ScanSessionContext';
import { DashboardPage } from '@/pages/DashboardPage';
import { ResearchAnalyticsPage } from '@/pages/ResearchAnalyticsPage';
import { AuthPage } from '@/pages/AuthPage';
import { AuthContext } from '@/context/contextStore';
import { HistoryPage } from '@/pages/HistoryPage';
import { HelpGuidePage } from '@/pages/HelpGuidePage';
import { FindingsTable } from '@/components/results/FindingsTable';

function renderWithProviders(ui) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={{ user: null, loading: false, configured: true, client: null }}>
      <ThemeProvider>
        <ScanSessionProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </ScanSessionProvider>
      </ThemeProvider>
      </AuthContext.Provider>
    </QueryClientProvider>
  );
}

describe('Phase 3.5 Usability, Truthfulness & Accessibility', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => ({ status: 'ok', version: '0.2.0', mode: 'local_only' }),
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('renders inviting Bento welcome state on Dashboard without empty zero KPI cards', () => {
    renderWithProviders(<DashboardPage />);
    expect(screen.getByText(/Verify dependencies before you install them/i)).toBeInTheDocument();
    expect(screen.getByText(/Get Started — Run a Scan/i)).toBeInTheDocument();
    expect(screen.queryByText(/Packages Scanned/i)).not.toBeInTheDocument();
  });

  it('waits for actual research artifacts instead of displaying fabricated metrics', () => {
    renderWithProviders(<ResearchAnalyticsPage />);
    expect(screen.getByRole('status', { name: 'Loading recorded research results' })).toBeInTheDocument();
    expect(screen.queryByText(/99%|100%/)).not.toBeInTheDocument();
  });

  it('provides real sign-in fields instead of the Phase 4 account placeholder', () => {
    renderWithProviders(<AuthPage />);
    expect(screen.getByLabelText(/Email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Password$/i)).toBeInTheDocument();
    expect(screen.queryByText(/Coming Soon/i)).not.toBeInTheDocument();
  });

  it('shows an honest empty state for saved account history', () => {
    renderWithProviders(<HistoryPage />);
    expect(screen.getByText(/No saved scans found/i)).toBeInTheDocument();
    expect(screen.getByText(/Only scans saved to your account appear here/i)).toBeInTheDocument();
  });

  it('renders beginner-friendly Help & Guide concepts', () => {
    renderWithProviders(<HelpGuidePage />);
    expect(screen.getByText(/What is a software dependency\?/i)).toBeInTheDocument();
    expect(screen.getByText(/What does "Package Not Found" mean\?/i)).toBeInTheDocument();
  });

  it('opens 5-step Evidence Storytelling Drawer when clicking View Details in FindingsTable', () => {
    const sampleResults = [
      {
        dependency: {
          ecosystem: 'npm',
          name: 'lodash',
          requested: '4.17.20',
          exact_version: '4.17.20',
          reference_kind: 'exact',
          contexts: [{ source: 'package.json:dependencies', declared_name: 'lodash', requested: '4.17.20', extras: [] }],
        },
        registry: { state: 'exists', version_state: 'exists', metadata: { latest_version: '4.18.1', version_count: 117 }, evidence: [] },
        vulnerabilities: {
          state: 'matched',
          assessed_version: '4.17.20',
          scope: 'exact_version',
          advisories: [
            {
              advisory_id: 'GHSA-29mw-wpgm-hmr9',
              aliases: ['CVE-2020-28500'],
              summary: 'Regular Expression Denial of Service in lodash',
              fixed_versions: ['4.17.21'],
              reported_malicious: false,
              evidence: [],
            },
          ],
          evidence: [],
        },
        findings: [
          {
            finding_type: 'registry_exists',
            severity: 'info',
            explanation: 'The public registry returned a matching package record.',
            evidence: [],
            confidence_limitations: 'Existence does not establish safety.',
            recommended_action: 'Review version findings.',
            rule_id: 'registry.exists',
          },
          {
            finding_type: 'known_vulnerability',
            severity: 'high',
            explanation: 'OSV matched GHSA-29mw-wpgm-hmr9.',
            evidence: [],
            confidence_limitations: 'Upstream reported finding.',
            recommended_action: 'Upgrade past 4.17.21.',
            rule_id: 'advisory.vulnerability',
          },
        ],
        risk_score: {
          value: 0,
          maximum: 30,
          review_threshold: 20,
          review_recommended: false,
          evidence_complete: true,
          contributions: { recent_release: 0, single_release: 0, similar_name: 0 },
          interpretation: 'Metadata-only heuristic review index.',
          rules_version: 'metadata-rules-1',
        },
        partial_failure: false,
      },
    ];
    renderWithProviders(<FindingsTable results={sampleResults} />);
    const buttons = screen.getAllByRole('button', { name: /View Details/i });
    fireEvent.click(buttons[0]);
    expect(screen.getByText(/1\. What Was Found/i)).toBeInTheDocument();
    expect(screen.getByText(/2\. Why It Matters/i)).toBeInTheDocument();
    expect(screen.getByText(/3\. What You Should Do Next/i)).toBeInTheDocument();
    expect(screen.getByText(/4\. Supporting Evidence Pipeline/i)).toBeInTheDocument();
    expect(screen.getByText(/5\. Advanced Technical Information/i)).toBeInTheDocument();
    expect(screen.getByText(/Metadata Suspicion Score/i)).toBeInTheDocument();
  });
});
