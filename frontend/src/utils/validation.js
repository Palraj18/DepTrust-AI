import {
  DEMO_MANUAL_PACKAGES,
  DEMO_PACKAGE_JSON,
  DEMO_REQUIREMENTS_TXT,
} from '@/utils/demoFixtures';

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

export const EXAMPLE_PACKAGE_JSON = DEMO_PACKAGE_JSON;
export const EXAMPLE_REQUIREMENTS_TXT = DEMO_REQUIREMENTS_TXT;
export const EXAMPLE_MANUAL_PACKAGES = DEMO_MANUAL_PACKAGES;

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
