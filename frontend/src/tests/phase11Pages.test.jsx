import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { ThemeProvider } from '@/context/ThemeContext';
import { ScanSessionProvider } from '@/context/ScanSessionContext';
import { AuthContext } from '@/context/contextStore';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { ToastProvider } from '@/components/ui/Toast';
import { LandingPage } from '@/pages/LandingPage';
import { ScannerPage } from '@/pages/ScannerPage';
import { ScanResultsPage } from '@/pages/ScanResultsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { VulnerabilitiesPage } from '@/pages/VulnerabilitiesPage';
import { ExplainabilityPage } from '@/pages/ExplainabilityPage';
import { ReportsPage } from '@/pages/ReportsPage';

function mount(ui) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <TooltipProvider>
          <ToastProvider>
            <AuthContext.Provider value={{ user: { id: 'u1', email: 'u1@example.test' }, loading: false, configured: true, client: null }}>
              <ScanSessionProvider>
                <MotionConfig reducedMotion="always">
                  <MemoryRouter>{ui}</MemoryRouter>
                </MotionConfig>
              </ScanSessionProvider>
            </AuthContext.Provider>
          </ToastProvider>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('Phase 11 redesigned pages & density integration', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => ({ status: 'ok', version: '0.8.1', mode: 'authenticated', authentication: 'supabase' }),
    });
  });

  afterEach(() => {
    cleanup();
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('renders LandingPage with 3D/SVG showcase and interactive verification pipeline', () => {
    mount(<LandingPage />);
    expect(screen.getByText(/Know what your code is/i)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'PyPI: requests==2.19.1' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'PyPI: requests==2.19.1' }));
    expect(screen.getByText(/matched \(5 advisories\)/)).toBeInTheDocument();
  });

  it('renders unified Scan Studio with quick modes and project scanner', () => {
    mount(<ScannerPage />);
    expect(screen.getByRole('heading', { name: 'New Dependency Scan' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Run this scan in the background/)).toBeInTheDocument();
    expect(screen.getByLabelText('Advanced scan mode')).toBeInTheDocument();
  });

  it('applies functional compact density attribute via SettingsPage', () => {
    mount(<SettingsPage />);
    const densitySelect = screen.getByLabelText('Layout Density');
    fireEvent.change(densitySelect, { target: { value: 'compact' } });
    expect(document.documentElement.dataset.density).toBe('compact');
    fireEvent.change(densitySelect, { target: { value: 'comfortable' } });
    expect(document.documentElement.dataset.density).toBe('comfortable');
  });

  it('renders honest empty states for ScanResultsPage, VulnerabilitiesPage, ExplainabilityPage, and ReportsPage', () => {
    mount(<ScanResultsPage />);
    expect(screen.getByText('No Scan Results Yet')).toBeInTheDocument();
    cleanup();
    mount(<VulnerabilitiesPage />);
    expect(screen.getByText('No Active Scan for OSV Vulnerability Analysis')).toBeInTheDocument();
    cleanup();
    mount(<ExplainabilityPage />);
    expect(screen.getByText('No Active Scan for Explainability Analysis')).toBeInTheDocument();
    cleanup();
    mount(<ReportsPage />);
    expect(screen.getByText('No Active Scan Report to Export')).toBeInTheDocument();
  });
});
