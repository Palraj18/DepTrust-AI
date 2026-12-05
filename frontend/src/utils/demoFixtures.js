// Realistic static demonstration fixtures & pure-JS Store ZIP generator.
// Scanner inputs only — packages are never downloaded, installed, or executed.

export const DEMO_MANUAL_PACKAGES = [
  { ecosystem: 'npm', name: 'lodash', version: '4.17.20' },
  { ecosystem: 'PyPI', name: 'requests', version: '==2.19.1' },
  { ecosystem: 'npm', name: '@types/is-number', version: '3.0.0' },
  { ecosystem: 'npm', name: 'react', version: '^18.0.0' },
  { ecosystem: 'PyPI', name: 'numpy', version: '>=1.26' },
  { ecosystem: 'npm', name: 'ai-fast-utils', version: '1.0.0' },
];

export const DEMO_PACKAGE_JSON = `{
  "name": "deptrust-demo-checkout-service",
  "private": true,
  "description": "Demonstration manifest for DepTrust AI static analysis only. Do NOT install.",
  "dependencies": {
    "lodash": "4.17.20",
    "@types/is-number": "3.0.0",
    "ai-fast-utils": "1.0.0"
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

export const DEMO_REQUIREMENTS_TXT = `# Demonstration input only. Do NOT install these intentionally outdated examples.
requests[socks]==2.19.1; python_version < "3.12"
fastapi==0.115.0
numpy>=1.26
ai-fast-utils==1.0.0
# Unsupported includes are recorded safely, never fetched:
-r other-requirements.txt`;

export const DEMO_SOURCE_EXAMPLES = {
  python: {
    path: 'app.py',
    projectName: 'DepTrust Python Demo API',
    language: 'python',
    aliases: '.helpers',
    content: `import os
import json
import requests
from PIL import Image
from fastapi import FastAPI
from .helpers import process
`,
  },
  javascript: {
    path: 'app.js',
    projectName: 'DepTrust Node Client Demo',
    language: 'javascript',
    aliases: '@/, ~components/',
    content: `import axios from 'axios';
import React from 'react';
import { formatInvoice } from '@/utils/format';

const client = axios.create();
export default function App() {
  return formatInvoice(client);
}
`,
  },
  typescript: {
    path: 'app.ts',
    projectName: 'DepTrust TypeScript SDK Demo',
    language: 'typescript',
    aliases: '@/, ~/lib/',
    content: `import type { AxiosResponse } from 'axios';
import { z } from 'zod';
import { parseConfig } from '@/lib/config';

const response: AxiosResponse = {} as AxiosResponse;
export const schema = z.object({ ok: z.boolean() });
export { response, parseConfig };
`,
  },
};

export const DEMO_MANIFEST_EXAMPLES = {
  'pyproject.toml': {
    path: 'pyproject.toml',
    projectName: 'DepTrust PyProject Demo',
    content: `[project]
name = "deptrust-demo-service"
version = "0.1.0"
description = "Static demonstration manifest for DepTrust AI only"
dependencies = [
  "requests==2.19.1",
  "fastapi==0.115.0",
  "numpy>=1.26",
  "ai-fast-utils==1.0.0",
]

[project.optional-dependencies]
dev = [
  "pytest>=8.0",
]
`,
  },
  Pipfile: {
    path: 'Pipfile',
    projectName: 'DepTrust Pipfile Demo',
    content: `[[source]]
url = "https://pypi.org/simple"
verify_ssl = true
name = "pypi"

[packages]
requests = "==2.19.1"
fastapi = "==0.115.0"
ai-fast-utils = "==1.0.0"

[dev-packages]
pytest = "*"
`,
  },
};

export const DEMO_LOCKFILE_EXAMPLES = {
  'package-lock.json': {
    path: 'package-lock.json',
    projectName: 'DepTrust npm Lockfile Demo',
    content: JSON.stringify(
      {
        name: 'deptrust-demo-lockfile',
        version: '1.0.0',
        lockfileVersion: 3,
        requires: true,
        packages: {
          '': {
            name: 'deptrust-demo-lockfile',
            version: '1.0.0',
            dependencies: {
              lodash: '4.17.20',
              '@types/is-number': '^3.0.0',
            },
          },
          'node_modules/lodash': {
            version: '4.17.20',
          },
          'node_modules/@types/is-number': {
            version: '3.0.0',
            dependencies: {
              'is-number': '7.0.0',
            },
          },
          'node_modules/is-number': {
            version: '7.0.0',
          },
        },
      },
      null,
      2
    ),
  },
  'pnpm-lock.yaml': {
    path: 'pnpm-lock.yaml',
    projectName: 'DepTrust pnpm Lockfile Demo',
    content: `lockfileVersion: '9.0'

importers:
  .:
    dependencies:
      lodash:
        specifier: 4.17.20
        version: 4.17.20
      react:
        specifier: ^18.2.0
        version: 18.2.0

packages:
  lodash@4.17.20:
    resolution: {integrity: sha512-v2kDEe57lecTulaDIuNTPy3Ry4gLGJ6Z1O3vE1krgXZNrsQ+LFTGHVxVjcXPs17LhbZVGedAJv8XZ1tvj5FvSg==}
  react@18.2.0:
    resolution: {integrity: sha512-/3IjMdb2L9QbBdWiW5e3P2/npwMBaU9mHCSCUzNln0ZCYbcfTsGyTJrU/kGemdH2IWmB2ioZ+zkxtmq6g09fGQ==}
`,
  },
  'Pipfile.lock': {
    path: 'Pipfile.lock',
    projectName: 'DepTrust Pipfile.lock Demo',
    content: JSON.stringify(
      {
        _meta: {
          hash: { sha256: '0000000000000000000000000000000000000000000000000000000000000000' },
          'pipfile-spec': 6,
          requires: { python_version: '3.11' },
        },
        default: {
          requests: { index: 'pypi', version: '==2.19.1' },
          fastapi: { index: 'pypi', version: '==0.115.0' },
        },
        develop: {
          pytest: { index: 'pypi', version: '==8.3.3' },
        },
      },
      null,
      2
    ),
  },
};

export const DEMO_GITHUB_REPO = {
  url: 'https://github.com/pypa/sampleproject',
  ref: 'main',
  projectName: 'PyPA Sample Project Demo',
};

export const DEMO_PROJECT_BUNDLE = [
  { path: 'app.py', type: 'text/x-python', content: DEMO_SOURCE_EXAMPLES.python.content },
  { path: 'src/client.js', type: 'text/javascript', content: DEMO_SOURCE_EXAMPLES.javascript.content },
  { path: 'package.json', type: 'application/json', content: DEMO_PACKAGE_JSON },
  { path: 'package-lock.json', type: 'application/json', content: DEMO_LOCKFILE_EXAMPLES['package-lock.json'].content },
  { path: 'pyproject.toml', type: 'application/toml', content: DEMO_MANIFEST_EXAMPLES['pyproject.toml'].content },
  { path: 'requirements.txt', type: 'text/plain', content: DEMO_REQUIREMENTS_TXT },
];

export function buildDemoFileObjects() {
  return DEMO_PROJECT_BUNDLE.map(
    (entry) => new File([entry.content], entry.path, { type: entry.type || 'text/plain' })
  );
}

// Compute IEEE 802.3 CRC-32 for pure-JS Store ZIP archive headers.
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function buildDemoProjectZipBlob(entries = DEMO_PROJECT_BUNDLE) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const item of entries) {
    const nameBytes = encoder.encode(item.path);
    const dataBytes = encoder.encode(item.content);
    const checksum = crc32(dataBytes);

    const local = new ArrayBuffer(30 + nameBytes.length);
    const lv = new DataView(local);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5985, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    new Uint8Array(local, 30).set(nameBytes);

    localParts.push(new Uint8Array(local), dataBytes);

    const central = new ArrayBuffer(46 + nameBytes.length);
    const cv = new DataView(central);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5985, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0x81a40000, true);
    cv.setUint32(42, offset, true);
    new Uint8Array(central, 46).set(nameBytes);

    centralParts.push(new Uint8Array(central));
    offset += 30 + nameBytes.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const eocd = new ArrayBuffer(22);
  const ev = new DataView(eocd);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, new Uint8Array(eocd)], {
    type: 'application/zip',
  });
}

export function buildDemoProjectZipFile() {
  const blob = buildDemoProjectZipBlob();
  return new File([blob], 'deptrust-demo-project.zip', { type: 'application/zip' });
}
