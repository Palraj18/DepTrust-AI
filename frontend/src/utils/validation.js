export const BACKEND_LIMITS = {
  maxRequestBytes: 1_048_576,
  maxManifestBytes: 262_144,
  maxDependencies: 100,
  maxNameChars: 256,
  maxManualPackages: 500,
  reportTtlSeconds: 1800,
  scanTimeoutSeconds: 60,
  scansPerMinute: 30,
};

export const EXAMPLE_PACKAGE_JSON = `{
  "name": "deptrust-scan-example-do-not-install",
  "private": true,
  "description": "Input for the scanner only. Contains an intentionally outdated dependency.",
  "dependencies": {
    "lodash": "4.17.20",
    "@types/is-number": "3.0.0"
  },
  "devDependencies": {
    "lodash": "4.17.20"
  },
  "optionalDependencies": {
    "local-example": "file:../not-fetched"
  },
  "peerDependencies": {
    "react": "^18.0.0"
  }
}`;

export const EXAMPLE_REQUIREMENTS_TXT = `# Scanner input only. Do NOT install this intentionally outdated example.
requests[socks]==2.19.1; python_version < "3.12"
numpy>=1.26
# Unsupported includes are recorded, never read:
-r other-requirements.txt`;

export const EXAMPLE_MANUAL_PACKAGES = [
  { ecosystem: 'npm', name: 'lodash', version: '4.17.20' },
  { ecosystem: 'PyPI', name: 'requests', version: '==2.19.1' },
  { ecosystem: 'npm', name: '@types/is-number', version: '3.0.0' },
  { ecosystem: 'PyPI', name: 'numpy', version: '>=1.26' },
];

export function validateManifestText(manifestType, content) {
  if (!content || !content.trim()) {
    return 'Manifest content cannot be empty.';
  }
  const byteLength = new TextEncoder().encode(content).length;
  if (byteLength > BACKEND_LIMITS.maxManifestBytes) {
    return `Manifest size (${byteLength} bytes) exceeds the ${BACKEND_LIMITS.maxManifestBytes} byte (256 KiB) backend limit.`;
  }
  if (manifestType === 'package.json') {
    try {
      const parsed = JSON.parse(content);
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return 'package.json root must be a JSON object.';
      }
    } catch (err) {
      return `Invalid JSON syntax: ${err.message}`;
    }
  }
  return null;
}

export async function validateManifestFile(file) {
  if (!file) return 'Select a package.json or requirements.txt file to upload.';
  if (file.size === 0) return 'Uploaded file is empty.';
  if (file.size > BACKEND_LIMITS.maxManifestBytes) {
    return `File exceeds the ${BACKEND_LIMITS.maxManifestBytes} byte (256 KiB) manifest limit.`;
  }
  try {
    const buffer = await file.arrayBuffer();
    const decoder = new TextDecoder('utf-8', { fatal: true });
    decoder.decode(buffer);
  } catch {
    return 'File must be valid UTF-8 text.';
  }
  return null;
}

export function inferManifestTypeFromFilename(filename) {
  const lower = (filename || '').toLowerCase();
  if (lower.endsWith('.json') || lower.includes('package')) {
    return 'package.json';
  }
  if (lower.endsWith('.txt') || lower.includes('requirements')) {
    return 'requirements.txt';
  }
  return null;
}

export function isValidUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test((value || '').trim());
}
