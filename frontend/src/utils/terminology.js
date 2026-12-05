/**
 * Shared plain-English cybersecurity & dependency verification terminology
 * definitions, version specification examples, and depth descriptions.
 * Keeps copy consistent across Scan Results, Dependency Graph, Dashboard,
 * Reports, Vulnerabilities Analysis, Package Details, and Help Guide.
 */

export const TERMINOLOGY_GUIDE = {
  exact_version_unknown: {
    term: 'Exact version unknown',
    title: 'Exact version unknown',
    tone: 'uncertain',
    summary:
      'The dependency was identified, but its exact installed version could not be determined from the supplied source files, manifests or available lockfile evidence.',
  },
  needs_review_version_unknown: {
    term: 'Needs Review — Version Unknown',
    title: 'Needs Review — Version Unknown',
    tone: 'uncertain',
    summary:
      'The package requires further verification because its exact installed version is unknown. Provide an exact version or supported lockfile to complete exact-version vulnerability verification.',
  },
  why_exact_version_required: {
    term: 'Why is an exact version required?',
    title: 'Why is an exact version required?',
    tone: 'info',
    paragraphs: [
      'Security vulnerabilities affect specific package versions. Without knowing the exact installed version, DepTrust AI cannot reliably determine which vulnerabilities apply.',
      'For example, requests==2.19.1 has known vulnerabilities, while newer versions may contain fixes.',
      'Provide an exact package version or supported lockfile to complete verification.',
    ],
  },
  confirmed_security_issues: {
    term: 'Confirmed Security Issues',
    title: 'Confirmed Security Issues',
    tone: 'vuln',
    summary:
      'Security advisories confirmed by the available scan evidence. Zero confirmed security issues does not guarantee that all dependencies are safe, especially when some versions remain unknown or verification is incomplete.',
  },
  no_exact_version_specified: {
    term: 'No exact version specified',
    title: 'No exact version specified',
    tone: 'uncertain',
    summary:
      'The dependency declaration allows multiple possible versions or does not specify a version. DepTrust AI does not guess which version is installed.',
  },
  dependency_depth: {
    term: 'Dependency Depth',
    title: 'Dependency Depth',
    tone: 'info',
    bullets: [
      'Depth 0: Main project.',
      'Depth 1: Direct dependencies.',
      'Depth 2: Dependencies of direct dependencies.',
      'Depth 3 and above: Deeper transitive dependencies.',
    ],
    footer: 'Only relationships supported by actual dependency evidence are shown.',
  },
  no_matched_advisories: {
    term: 'No Matched Advisories',
    title: 'No Matched Advisories',
    tone: 'exists',
    summary:
      'The verified package version has no matching known advisories in the consulted vulnerability database at the time of verification. This does not guarantee complete safety.',
  },
};

export const UNKNOWN_VERSION_RECOMMENDED_ACTION =
  'Provide an exact package version or upload a supported lockfile to complete vulnerability verification.';

export const VERSION_SPEC_EXAMPLES = [
  { spec: 'requests', meaning: 'Exact version unknown.', kind: 'unknown' },
  { spec: 'requests>=2.19.1', meaning: 'Version range.', kind: 'range' },
  { spec: 'requests==2.19.1', meaning: 'Exact version specified.', kind: 'exact' },
  { spec: 'react@^18.0.0', meaning: 'Version range.', kind: 'range' },
  { spec: 'react@18.2.0', meaning: 'Exact version specified.', kind: 'exact' },
];

export const VERSION_RANGE_LIMITATION_NOTE =
  'A version range does not necessarily identify the version actually installed.';

export function formatIncompleteAssessmentMessage(unknownCount, verificationFailures = 0) {
  const parts = [];
  if (unknownCount > 0) {
    parts.push(
      `${unknownCount} ${unknownCount === 1 ? 'dependency has an unknown exact version' : 'dependencies have unknown exact versions'}.`
    );
  }
  if (verificationFailures > 0) {
    parts.push(
      `${verificationFailures} ${verificationFailures === 1 ? 'dependency had an incomplete verification check' : 'dependencies had incomplete verification checks'}.`
    );
  }
  if (parts.length === 0) return '';
  return `Vulnerability assessment is incomplete. ${parts.join(' ')} Provide exact versions or a supported lockfile for more complete verification.`;
}
