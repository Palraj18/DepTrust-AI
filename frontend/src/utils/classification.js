// Exact backend state mappings paired with plain-English terminology.
// Preserves non-binary distinctions: "Found" never claims "completely safe".

export const REGISTRY_STATE_META = {
  exists: {
    label: 'Package Found',
    shortLabel: 'Found',
    tone: 'exists',
    description: 'Listed on the public registry. Finding a package does not guarantee it is safe.',
  },
  not_found_public: {
    label: 'Package Not Found',
    shortLabel: 'Not Found',
    tone: 'absent',
    description: 'Not listed in the public registry. May be a typo, private package, removed package, or AI hallucination.',
  },
  unknown: {
    label: 'Could Not Verify',
    shortLabel: 'Needs Review',
    tone: 'uncertain',
    description: 'Registry check failed or timed out. Never treated as safe or confirmed missing.',
  },
  unsupported: {
    label: 'Unsupported Source',
    shortLabel: 'Needs Review',
    tone: 'unsupported',
    description: 'Local path, URL, git link, or include directive was recorded without downloading external code.',
  },
  invalid: {
    label: 'Invalid Name or Spec',
    shortLabel: 'Needs Review',
    tone: 'unsupported',
    description: 'Package name or version format is invalid and was not sent to the registry.',
  },
};

export const VERSION_STATE_META = {
  exists: {
    label: 'Version Listed',
    tone: 'exists',
    description: 'This exact version exists in the public registry.',
  },
  not_found: {
    label: 'Version Not Found',
    tone: 'absent',
    description: 'The package exists, but this exact version number was not found.',
  },
  unresolved: {
    label: 'Version Range (Not Exact)',
    tone: 'uncertain',
    description: 'A range or tag (like ^18.0.0) does not pinpoint a single version for vulnerability lookup.',
  },
  unknown: {
    label: 'Version Unverified',
    tone: 'uncertain',
    description: 'Version existence could not be confirmed.',
  },
  not_checked: {
    label: 'Not Checked',
    tone: 'unsupported',
    description: 'Version check was skipped for this entry.',
  },
};

export const ADVISORY_STATE_META = {
  matched: {
    label: 'Known Security Issues',
    tone: 'vuln',
    description: 'OSV reported one or more security advisories for this exact version.',
  },
  no_known_advisories: {
    label: 'No Known Issues Found',
    tone: 'exists',
    description: 'No matching advisories were found in OSV right now. Still review before trusting unfamiliar packages.',
  },
  unknown: {
    label: 'Security Check Incomplete',
    tone: 'uncertain',
    description: 'Security advisory lookup could not finish completely.',
  },
  not_checked: {
    label: 'Security Check Skipped',
    tone: 'unsupported',
    description: 'Security advisories were not checked for this entry.',
  },
  version_unresolved: {
    label: 'Pin Exact Version to Check',
    tone: 'uncertain',
    description: 'Only exact pinned versions can be checked against known security advisories.',
  },
};

export const SEVERITY_META = {
  critical: { label: 'Critical', tone: 'malicious', order: 0 },
  high: { label: 'High', tone: 'vuln', order: 1 },
  medium: { label: 'Medium', tone: 'absent', order: 2 },
  low: { label: 'Low', tone: 'suspicious', order: 3 },
  info: { label: 'Info', tone: 'uncertain', order: 4 },
};

export const FINDING_TYPE_LABELS = {
  reported_malicious: 'Reported Malicious Package',
  known_vulnerability: 'Known Security Vulnerability',
  package_not_found: 'Package Not Found in Registry',
  version_not_found: 'Requested Version Not Found',
  suspicious_indicator: 'Suspicious Metadata Indicator',
  insufficient_evidence: 'Needs Review (Incomplete Check)',
  version_unresolved: 'Exact Version Needed',
  unsupported_reference: 'Unsupported External or Local Source',
  invalid_dependency: 'Invalid Package Syntax',
  conditional_dependency: 'Platform-Specific Requirement',
  registry_exists: 'Package Found in Public Registry',
  version_exists: 'Exact Version Verified',
  no_known_advisories: 'No Matching Known Advisories',
};

export const STRATEGY_META = {
  hybrid: {
    label: 'Hybrid AI Analysis — Registry, advisories, rules and experimental naming ML',
    shortLabel: 'Hybrid AI Analysis',
    description:
      'Checks public npm/PyPI registries, exact-version OSV advisories, explainable rules, and experimental naming ML. Naming scores never prove malware or safety.',
  },
  registry_osv: {
    label: 'Security Verification — Registry and exact-version advisories',
    shortLabel: 'Security Verification',
    description:
      'Checks package/version existence in public registries paired with exact-version OSV advisories without experimental naming ML.',
  },
  registry_only: {
    label: 'Registry Verification — Package and version existence',
    shortLabel: 'Registry Verification',
    description:
      'Checks only whether packages and exact versions exist on public npm or PyPI. Registry listing alone never proves safety.',
  },
};

export function getToneStyles(tone) {
  switch (tone) {
    case 'exists':
      return {
        backgroundColor: 'var(--status-exists-bg)',
        color: 'var(--status-exists-fg)',
        borderColor: 'var(--status-exists-border)',
      };
    case 'absent':
      return {
        backgroundColor: 'var(--status-absent-bg)',
        color: 'var(--status-absent-fg)',
        borderColor: 'var(--status-absent-border)',
      };
    case 'vuln':
      return {
        backgroundColor: 'var(--status-vuln-bg)',
        color: 'var(--status-vuln-fg)',
        borderColor: 'var(--status-vuln-border)',
      };
    case 'malicious':
      return {
        backgroundColor: 'var(--status-malicious-bg)',
        color: 'var(--status-malicious-fg)',
        borderColor: 'var(--status-malicious-border)',
      };
    case 'suspicious':
      return {
        backgroundColor: 'var(--status-suspicious-bg)',
        color: 'var(--status-suspicious-fg)',
        borderColor: 'var(--status-suspicious-border)',
      };
    case 'uncertain':
      return {
        backgroundColor: 'var(--status-uncertain-bg)',
        color: 'var(--status-uncertain-fg)',
        borderColor: 'var(--status-uncertain-border)',
      };
    default:
      return {
        backgroundColor: 'var(--status-unsupported-bg)',
        color: 'var(--status-unsupported-fg)',
        borderColor: 'var(--status-unsupported-border)',
      };
  }
}

export function getPrimaryObservationCategory(pkgResult) {
  const types = new Set((pkgResult.findings || []).map((f) => f.finding_type));
  if (types.has('reported_malicious')) {
    return { key: 'reported_malicious', label: 'Reported Malicious', tone: 'malicious', priority: 1 };
  }
  if (types.has('known_vulnerability')) {
    return { key: 'known_vulnerability', label: 'Vulnerable', tone: 'vuln', priority: 2 };
  }
  if (pkgResult.registry?.state === 'not_found_public') {
    return { key: 'package_not_found', label: 'Not Found', tone: 'absent', priority: 3 };
  }
  if (pkgResult.registry?.version_state === 'not_found') {
    return { key: 'version_not_found', label: 'Version Missing', tone: 'absent', priority: 4 };
  }
  if (types.has('suspicious_indicator')) {
    return { key: 'suspicious_indicator', label: 'Needs Review', tone: 'suspicious', priority: 5 };
  }
  if (pkgResult.registry?.state === 'unsupported' || pkgResult.registry?.state === 'invalid') {
    return {
      key: 'unsupported',
      label: pkgResult.registry.state === 'invalid' ? 'Invalid Entry' : 'Needs Review',
      tone: 'unsupported',
      priority: 6,
    };
  }
  if (
    pkgResult.registry?.state === 'unknown' ||
    pkgResult.vulnerabilities?.state === 'unknown' ||
    pkgResult.vulnerabilities?.state === 'version_unresolved' ||
    types.has('insufficient_evidence')
  ) {
    return { key: 'uncertain', label: 'Needs Review', tone: 'uncertain', priority: 7 };
  }
  if (pkgResult.registry?.state === 'exists') {
    return { key: 'verified_no_match', label: 'Found • No Known Issues', tone: 'exists', priority: 8 };
  }
  return { key: 'uncertain', label: 'Needs Review', tone: 'uncertain', priority: 9 };
}

export function collectFixedVersions(pkgResult) {
  const fixed = new Set();
  for (const adv of pkgResult?.vulnerabilities?.advisories || []) {
    for (const v of adv.fixed_versions || []) {
      if (v) fixed.add(v);
    }
  }
  return Array.from(fixed);
}

export function getPlainSummaryForPackage(pkgResult) {
  const cat = getPrimaryObservationCategory(pkgResult);
  const advCount = pkgResult?.vulnerabilities?.advisories?.length || 0;
  const fixed = collectFixedVersions(pkgResult);

  switch (cat.key) {
    case 'reported_malicious':
      return {
        headline: 'Flagged in malicious-package reports.',
        nextStep: 'Do not install this package. Remove it and verify your code source.',
      };
    case 'known_vulnerability':
      return {
        headline: `${advCount} known security issue${advCount === 1 ? '' : 's'} found for version ${pkgResult.dependency?.exact_version || pkgResult.dependency?.requested}.`,
        nextStep: fixed.length > 0
          ? `Review advisories; source reports fixed boundaries at ${fixed.slice(0, 3).join(', ')}.`
          : 'Avoid this version and inspect the security issues for remediation guidance.',
      };
    case 'package_not_found':
      return {
        headline: 'Package name was not found on the public registry.',
        nextStep: 'Check spelling carefully or confirm if this name was hallucinated by an AI assistant.',
      };
    case 'version_not_found':
      return {
        headline: `Package exists, but version ${pkgResult.dependency?.exact_version || pkgResult.dependency?.requested} was not found.`,
        nextStep: 'Verify available versions on the registry instead of blindly picking latest.',
      };
    case 'suspicious_indicator':
      return {
        headline: 'Package has metadata warning signs (e.g., deprecated, yanked, or very new).',
        nextStep: 'Review the publisher and notice details before installing.',
      };
    case 'unsupported':
      return {
        headline: pkgResult.dependency?.diagnostic || 'Uses a local path, URL, or include directive.',
        nextStep: 'Inspect this external source manually; DepTrust never downloads arbitrary URLs.',
      };
    case 'uncertain':
      if (pkgResult.vulnerabilities?.state === 'version_unresolved') {
        return {
          headline: 'Version range cannot pinpoint an exact installed version.',
          nextStep: 'Pin an exact version (e.g. from a lockfile) to check known vulnerabilities.',
        };
      }
      return {
        headline: 'Verification could not be completed due to a registry or network limit.',
        nextStep: 'Retry the scan before trusting or installing this package.',
      };
    default:
      return {
        headline: 'Listed in public registry with no matching known advisories.',
        nextStep: 'Verify this is the exact package you intended to install.',
      };
  }
}

export function sortFindingsBySeverity(findings = []) {
  return [...findings].sort((a, b) => {
    const ao = SEVERITY_META[a.severity]?.order ?? 99;
    const bo = SEVERITY_META[b.severity]?.order ?? 99;
    return ao - bo;
  });
}

export function deriveAggregateMetrics(scans) {
  if (!scans || scans.length === 0) {
    return {
      totalScans: 0,
      totalDependencies: 0,
      totalDeclarations: 0,
      registryExists: 0,
      confirmedAbsent: 0,
      vulnerableDeps: 0,
      reportedMaliciousDeps: 0,
      needsReviewPackages: 0,
      suspiciousFindings: 0,
      uncertainFindings: 0,
      unsupportedDeps: 0,
      partialFailures: 0,
      uniqueAdvisoriesCount: 0,
      ecosystemCounts: { npm: 0, PyPI: 0 },
      categoryDistribution: [],
    };
  }

  let totalDependencies = 0;
  let totalDeclarations = 0;
  let registryExists = 0;
  let confirmedAbsent = 0;
  let vulnerableDeps = 0;
  let reportedMaliciousDeps = 0;
  let needsReviewPackages = 0;
  let suspiciousFindings = 0;
  let uncertainFindings = 0;
  let unsupportedDeps = 0;
  let partialFailures = 0;
  const advisoryIds = new Set();
  const ecosystemCounts = { npm: 0, PyPI: 0 };
  const categoryMap = new Map();

  for (const scan of scans) {
    const s = scan.summary || {};
    totalDependencies += s.total_dependencies || 0;
    totalDeclarations += s.total_declarations || 0;
    registryExists += s.registry?.exists || 0;
    confirmedAbsent += s.registry?.not_found_public || 0;
    vulnerableDeps += s.vulnerable_dependencies || 0;
    reportedMaliciousDeps += s.reported_malicious_dependencies || 0;
    suspiciousFindings += s.suspicious_findings || 0;
    uncertainFindings += s.uncertain_findings || 0;
    unsupportedDeps += s.unsupported_dependencies || 0;
    partialFailures += s.partial_failures || 0;

    for (const res of scan.results || []) {
      const eco = res.dependency?.ecosystem;
      if (eco === 'npm' || eco === 'PyPI') {
        ecosystemCounts[eco] += 1;
      }
      for (const adv of res.vulnerabilities?.advisories || []) {
        advisoryIds.add(adv.advisory_id);
      }
      const cat = getPrimaryObservationCategory(res);
      if (['suspicious_indicator', 'unsupported', 'uncertain'].includes(cat.key)) {
        needsReviewPackages += 1;
      }
      categoryMap.set(cat.label, (categoryMap.get(cat.label) || 0) + 1);
    }
  }

  return {
    totalScans: scans.length,
    totalDependencies,
    totalDeclarations,
    registryExists,
    confirmedAbsent,
    vulnerableDeps,
    reportedMaliciousDeps,
    needsReviewPackages,
    suspiciousFindings,
    uncertainFindings,
    unsupportedDeps,
    partialFailures,
    uniqueAdvisoriesCount: advisoryIds.size,
    ecosystemCounts,
    categoryDistribution: Array.from(categoryMap.entries()).map(([name, value]) => ({ name, value })),
  };
}
