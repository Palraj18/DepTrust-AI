import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ManualScannerForm } from '@/components/scanner/ManualScannerForm';
import { ManifestEditorForm } from '@/components/scanner/ManifestEditorForm';
import { FileUploadForm } from '@/components/scanner/FileUploadForm';
import { AdvancedScanner } from '@/components/scanner/AdvancedScanner';
import { buildDemoProjectZipBlob } from '@/utils/demoFixtures';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'demo-user' } }) }));
vi.mock('@/hooks/useScanSession', () => ({ useScanSession: () => ({ addScanReport: vi.fn() }) }));

afterEach(() => {
  cleanup();
});

function withProviders(ui) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('Phase 11.4.3 Scan Studio Demonstration Examples', () => {
  it('loads manual package demo without auto-submitting and guards against accidental overwrite', async () => {
    const mutateAsync = vi.fn();
    withProviders(<ManualScannerForm mutation={{ mutateAsync, isPending: false, error: null }} />);

    await userEvent.click(screen.getByRole('button', { name: 'Load Demo Example' }));
    expect(screen.getByText('Demo Packages Loaded')).toBeInTheDocument();
    expect(screen.getByDisplayValue('lodash')).toBeInTheDocument();
    expect(screen.getByDisplayValue('requests')).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Clear Example' }));
    expect(screen.queryByText('Demo Packages Loaded')).not.toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Package Name'), 'custom-pkg');
    await userEvent.click(screen.getByRole('button', { name: 'Load Demo Example' }));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Keep My Edits' }));
    expect(screen.getByDisplayValue('custom-pkg')).toBeInTheDocument();
  });

  it('loads package.json and requirements.txt manifest demos cleanly', async () => {
    const mutateAsync = vi.fn();
    withProviders(
      <ManifestEditorForm
        manifestType="package.json"
        mutation={{ mutateAsync, isPending: false, error: null }}
      />
    );
    await userEvent.click(screen.getByRole('button', { name: 'Load Demo package.json' }));
    expect(screen.getByText('Demo package.json Loaded')).toBeInTheDocument();
    expect(screen.getByLabelText(/package.json Contents/i).value).toContain('ai-fast-utils');
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('populates FileUploadForm with demo manifest File objects without auto-submitting', async () => {
    const mutateAsync = vi.fn();
    withProviders(<FileUploadForm mutation={{ mutateAsync, isPending: false, error: null }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Load Demo requirements.txt' }));
    expect(screen.getByText('Demo Manifest File Loaded')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove selected file' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload & Scan File' })).not.toBeDisabled();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('loads TOML/Pipfile, Lockfile, Multi-File, ZIP, and GitHub demos in AdvancedScanner', async () => {
    withProviders(<AdvancedScanner />);

    // Beginner-friendly strategy labels
    expect(screen.getByRole('option', { name: /Hybrid AI Analysis/ })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Security Verification/ })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Registry Verification/ })).toBeInTheDocument();

    // Manifest mode: pyproject.toml -> Pipfile
    await userEvent.click(screen.getByRole('button', { name: 'TOML / Pipfile' }));
    await userEvent.click(screen.getByRole('button', { name: 'Load Demo pyproject.toml' }));
    expect(screen.getByLabelText('Manifest or lockfile content').value).toContain('requests==2.19.1');
    await userEvent.click(screen.getByRole('button', { name: 'Pipfile' }));
    expect(screen.getByLabelText('File path')).toHaveValue('Pipfile');
    expect(screen.getByLabelText('Manifest or lockfile content').value).toContain('[packages]');

    // Lockfile mode: package-lock.json
    await userEvent.click(screen.getByRole('button', { name: 'Lockfile' }));
    await userEvent.click(screen.getByRole('button', { name: 'Load Demo package-lock.json' }));
    expect(screen.getByLabelText('Manifest or lockfile content').value).toContain('node_modules/@types/is-number');

    // Multi-File mode
    await userEvent.click(screen.getByRole('button', { name: 'Multi-File' }));
    await userEvent.click(screen.getByRole('button', { name: 'Load Multi-File Demo' }));
    expect(screen.getByText('app.py')).toBeInTheDocument();
    expect(screen.getByText('package.json')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Remove app.py' }));
    expect(screen.queryByText('app.py')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear All' }));
    expect(screen.queryByText('package.json')).not.toBeInTheDocument();

    // ZIP Archive mode
    await userEvent.click(screen.getByRole('button', { name: 'ZIP Archive' }));
    await userEvent.click(screen.getByRole('button', { name: 'Load Demo ZIP' }));
    expect(screen.getByText('deptrust-demo-project.zip')).toBeInTheDocument();

    // GitHub Repo mode
    await userEvent.click(screen.getByRole('button', { name: 'GitHub Repo' }));
    await userEvent.click(screen.getByRole('button', { name: 'Load Demo Repository' }));
    expect(screen.getByLabelText('Public GitHub repository URL')).toHaveValue(
      'https://github.com/pypa/sampleproject'
    );
  });

  it('builds a valid PKZIP archive blob starting with PK magic signature', async () => {
    const blob = buildDemoProjectZipBlob();
    const header = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
    expect(Array.from(header)).toEqual([0x50, 0x4b, 0x03, 0x04]);
    expect(blob.size).toBeGreaterThan(500);
  });
});
