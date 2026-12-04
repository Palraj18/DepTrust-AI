import { describe, it, expect } from 'vitest';
import {
  deriveAggregateMetrics,
  getPrimaryObservationCategory,
} from '@/utils/classification';
import { formatSourceLinkLabel, parseCsvRows } from '@/utils/formatters';
import { BACKEND_LIMITS, validateManifestText } from '@/utils/validation';

describe('Classification & Validation Utilities', () => {
  it('never classifies registry existence with unresolved version as verified no match', () => {
    const pkg = {
      dependency: { ecosystem: 'npm', name: 'react', requested: '^18.0.0', reference_kind: 'range' },
      registry: { state: 'exists', version_state: 'unresolved' },
      vulnerabilities: { state: 'version_unresolved', advisories: [] },
      findings: [{ finding_type: 'version_unresolved', severity: 'medium' }],
      risk_score: { value: null, maximum: 30, evidence_complete: false },
    };
    const cat = getPrimaryObservationCategory(pkg);
    expect(cat.key).toBe('uncertain');
    expect(cat.tone).toBe('uncertain');
  });

  it('prioritizes reported_malicious above known_vulnerability', () => {
    const pkg = {
      dependency: { ecosystem: 'npm', name: 'evil-pkg', requested: '1.0.0' },
      registry: { state: 'not_found_public', version_state: 'not_found' },
      vulnerabilities: { state: 'matched', advisories: [{ advisory_id: 'MAL-2026-1', reported_malicious: true }] },
      findings: [
        { finding_type: 'package_not_found', severity: 'high' },
        { finding_type: 'reported_malicious', severity: 'critical' },
      ],
    };
    expect(getPrimaryObservationCategory(pkg).key).toBe('reported_malicious');
  });

  it('derives zeroed metrics cleanly when no scans exist', () => {
    const metrics = deriveAggregateMetrics([]);
    expect(metrics.totalScans).toBe(0);
    expect(metrics.totalDependencies).toBe(0);
    expect(metrics.categoryDistribution).toEqual([]);
  });

  it('validates manifest byte limits and package.json syntax', () => {
    expect(validateManifestText('package.json', '')).toMatch(/empty/i);
    expect(validateManifestText('package.json', '{bad json')).toMatch(/Invalid JSON/i);
    expect(validateManifestText('package.json', '[]')).toMatch(/JSON object/i);
    expect(validateManifestText('package.json', '{"dependencies":{"lodash":"4.17.20"}}')).toBeNull();
    const oversized = 'a'.repeat(BACKEND_LIMITS.maxManifestBytes + 10);
    expect(validateManifestText('requirements.txt', oversized)).toMatch(/exceeds/i);
  });

  it('parses quoted CSV rows safely and formats readable URL labels', () => {
    const csv = 'scan_id,package,explanation\n123,"@types/is-number","Line 1, ""quoted"""';
    const parsed = parseCsvRows(csv);
    expect(parsed.headers).toEqual(['scan_id', 'package', 'explanation']);
    expect(parsed.rows[0]).toEqual(['123', '@types/is-number', 'Line 1, "quoted"']);
    expect(formatSourceLinkLabel('https://osv.dev/vulnerability/GHSA-29mw-wpgm-hmr9')).toBe('OSV Advisory (GHSA-29mw-wpgm-hmr9)');
    expect(formatSourceLinkLabel('https://nvd.nist.gov/vuln/detail/CVE-2020-28500')).toBe('NVD (CVE-2020-28500)');
  });
});
