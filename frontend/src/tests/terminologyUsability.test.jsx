import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  deriveScanBreakdown,
  formatDepthDescription,
  formatGraphSecurityState,
  getPlainSummaryForPackage,
  getPrimaryObservationCategory,
} from '@/utils/classification';
import { formatIncompleteAssessmentMessage } from '@/utils/terminology';
import { ConceptTooltip, TooltipProvider } from '@/components/ui/Tooltip';
import { IncompleteAssessmentBanner, ScanOutcomeBreakdown } from '@/components/results/VersionGuidance';
import { FindingsTable } from '@/components/results/FindingsTable';
import DependencyGraph from '@/components/results/DependencyGraph';

vi.mock('@/hooks/useTheme', () => ({ useTheme: () => ({ resolvedTheme: 'dark' }) }));
vi.mock('@xyflow/react', () => ({
  ReactFlow: ({ children }) => <div>{children}</div>,
  Background: () => null,
  Controls: () => null,
  Position: { Right: 'right', Left: 'left' },
}));

afterEach(cleanup);

describe('Phase 11.4.3 Beginner-Friendly Terminology & Dynamic Assessment Warnings', () => {
  it('labels unresolved exact version as Needs Review — Version Unknown while preserving non-version Needs Review reasons', () => {
    const unresolvedPkg = {
      dependency: { ecosystem: 'PyPI', name: 'requests', requested: '>=2.19.1', reference_kind: 'range' },
      registry: { state: 'exists', version_state: 'unresolved' },
      vulnerabilities: { state: 'version_unresolved', advisories: [] },
      findings: [{ finding_type: 'version_unresolved', severity: 'medium' }],
    };
    const unresolvedCat = getPrimaryObservationCategory(unresolvedPkg);
    expect(unresolvedCat.key).toBe('uncertain');
    expect(unresolvedCat.label).toBe('Needs Review — Version Unknown');
    expect(getPlainSummaryForPackage(unresolvedPkg).nextStep).toContain(
      'Provide an exact package version or upload a supported lockfile to complete vulnerability verification.'
    );

    const networkFailurePkg = {
      dependency: { ecosystem: 'npm', name: 'axios', requested: '1.6.0', exact_version: '1.6.0' },
      registry: { state: 'unknown', version_state: 'unknown' },
      vulnerabilities: { state: 'unknown', advisories: [] },
      partial_failure: true,
      findings: [{ finding_type: 'insufficient_evidence', severity: 'medium' }],
    };
    const networkCat = getPrimaryObservationCategory(networkFailurePkg);
    expect(networkCat.key).toBe('uncertain');
    expect(networkCat.label).toBe('Needs Review');

    const unsupportedPkg = {
      dependency: { ecosystem: 'npm', name: 'local-helper', requested: 'file:../local', reference_kind: 'unsupported' },
      registry: { state: 'unsupported', version_state: 'not_checked' },
      vulnerabilities: { state: 'not_checked', advisories: [] },
      findings: [{ finding_type: 'unsupported_reference', severity: 'medium' }],
    };
    expect(getPrimaryObservationCategory(unsupportedPkg).label).toBe('Needs Review');
  });

  it('computes dynamic breakdown counts and suppresses incomplete assessment warnings when all versions are pinned', () => {
    const cleanReport = {
      results: [
        {
          dependency: { ecosystem: 'npm', name: 'react', requested: '18.2.0', exact_version: '18.2.0' },
          registry: { state: 'exists', version_state: 'exists' },
          vulnerabilities: { state: 'no_known_advisories', advisories: [] },
          findings: [{ finding_type: 'no_known_advisories', severity: 'info' }],
          ml: { available: false, state: 'unavailable' },
        },
      ],
    };
    const cleanBreakdown = deriveScanBreakdown(cleanReport);
    expect(cleanBreakdown.unknownExactVersions).toBe(0);
    expect(cleanBreakdown.noMatchedAdvisories).toBe(1);
    expect(formatIncompleteAssessmentMessage(cleanBreakdown.unknownExactVersions)).toBe('');

    const { container } = render(
      <TooltipProvider>
        <IncompleteAssessmentBanner breakdown={cleanBreakdown} />
      </TooltipProvider>
    );
    expect(container.firstChild).toBeNull();

    const incompleteReport = {
      results: [
        ...cleanReport.results,
        {
          dependency: { ecosystem: 'PyPI', name: 'requests', requested: '' },
          registry: { state: 'exists', version_state: 'unresolved' },
          vulnerabilities: { state: 'version_unresolved', advisories: [] },
          findings: [{ finding_type: 'version_unresolved', severity: 'medium' }],
          ml: { available: true, state: 'no_naming_indicator' },
        },
        {
          dependency: { ecosystem: 'npm', name: 'react', requested: '^18.0.0' },
          registry: { state: 'exists', version_state: 'unresolved' },
          vulnerabilities: { state: 'version_unresolved', advisories: [] },
          findings: [],
          ml: { available: true, state: 'no_naming_indicator' },
        },
        {
          dependency: { ecosystem: 'npm', name: 'unknown-fake', requested: '1.0.0' },
          registry: { state: 'not_found_public', version_state: 'not_found' },
          vulnerabilities: { state: 'not_checked', advisories: [] },
          findings: [{ finding_type: 'package_not_found', severity: 'high' }],
          ml: { available: true, state: 'naming_indicator' },
        },
      ],
    };
    const mixed = deriveScanBreakdown(incompleteReport);
    expect(mixed.unknownExactVersions).toBe(2);
    expect(mixed.noMatchedAdvisories).toBe(1);
    expect(mixed.missingPackages).toBe(1);
    expect(mixed.experimentalMlAssessments).toBe(3);

    render(
      <TooltipProvider>
        <IncompleteAssessmentBanner breakdown={mixed} />
        <ScanOutcomeBreakdown breakdown={mixed} />
      </TooltipProvider>
    );
    expect(
      screen.getByText(/2 dependencies have unknown exact versions/i)
    ).toBeInTheDocument();
    expect(screen.getByText('Confirmed Security Issues')).toBeInTheDocument();
    expect(screen.getByText('Unknown Exact Versions')).toBeInTheDocument();
    expect(screen.getByText('No Matched Advisories')).toBeInTheDocument();
    expect(screen.getByText('Verification Failures')).toBeInTheDocument();
    expect(screen.getByText('Missing Packages')).toBeInTheDocument();
    expect(screen.getByText('Experimental ML Assessments')).toBeInTheDocument();
  });

  it('displays improved terminology in FindingsTable and DependencyGraph including root Not specified', () => {
    const tableResults = [
      {
        dependency: { ecosystem: 'PyPI', name: 'requests', requested: '', reference_kind: 'unversioned' },
        registry: { state: 'exists', version_state: 'unresolved' },
        vulnerabilities: { state: 'version_unresolved', advisories: [] },
        findings: [{ finding_type: 'version_unresolved', severity: 'medium' }],
      },
    ];
    render(
      <TooltipProvider>
        <FindingsTable results={tableResults} />
      </TooltipProvider>
    );
    expect(screen.getAllByText('No exact version specified').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Needs Review — Version Unknown').length).toBeGreaterThan(0);

    cleanup();
    const graph = {
      nodes: [
        { id: 'root', name: 'demo-app', kind: 'project', depth: 0, path: ['root'] },
        {
          id: 'pkg1',
          name: 'requests',
          kind: 'package',
          ecosystem: 'PyPI',
          version: null,
          depth: 1,
          path: ['root', 'pkg1'],
          security_state: 'version_unresolved',
        },
        {
          id: 'pkg2',
          name: 'urllib3',
          kind: 'package',
          ecosystem: 'PyPI',
          version: '2.0.7',
          depth: 2,
          path: ['root', 'pkg1', 'pkg2'],
          security_state: 'no_known_matches',
        },
      ],
      edges: [
        { source: 'root', target: 'pkg1', relation: 'declared' },
        { source: 'pkg1', target: 'pkg2', relation: 'lock_dependency' },
      ],
    };

    expect(formatDepthDescription(0)).toBe('Depth 0 — Main project');
    expect(formatDepthDescription(1)).toBe('Depth 1 — Direct dependency');
    expect(formatDepthDescription(2)).toBe('Depth 2 — Dependency of direct dependency');
    expect(formatDepthDescription(3)).toBe('Depth 3 — Deeper transitive dependency');
    expect(formatGraphSecurityState(graph.nodes[1])).toBe('Needs Review — Version Unknown');

    render(
      <TooltipProvider>
        <DependencyGraph graph={graph} />
      </TooltipProvider>
    );
    expect(screen.getByText('Not specified')).toBeInTheDocument();
    expect(screen.getAllByText('Exact version unknown').length).toBeGreaterThanOrEqual(2);
  });

  it('supports click/tap open, Escape dismissal, and outside dismissal on ConceptTooltip', async () => {
    const user = userEvent.setup();
    render(
      <div>
        <button type="button">Outside target</button>
        <TooltipProvider>
          <ConceptTooltip concept="why_exact_version_required" />
        </TooltipProvider>
      </div>
    );

    const trigger = screen.getByRole('button', {
      name: /Explain Why is an exact version required/i,
    });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByText(/requests==2\.19\.1/i).length).toBeGreaterThan(0);

    await user.keyboard('{Escape}');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await user.click(screen.getByRole('button', { name: 'Outside target' }));
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });
});
