export function formatUtcTimestamp(isoString) {
  if (!isoString) return 'Unavailable';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Invalid timestamp';
  return date.toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC');
}

export function formatRelativeTime(isoString) {
  if (!isoString) return 'Unknown';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  const diffSec = Math.round((Date.now() - date.getTime()) / 1000);
  if (diffSec < 0) {
    const abs = Math.abs(diffSec);
    if (abs < 60) return `in ${abs}s`;
    return `in ${Math.round(abs / 60)}m`;
  }
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.round(diffSec / 60)}m ago`;
  return `${Math.round(diffSec / 3600)}h ago`;
}

export function formatDurationMs(ms) {
  if (typeof ms !== 'number' || Number.isNaN(ms)) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function formatBytes(bytes) {
  if (typeof bytes !== 'number' || Number.isNaN(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

export function formatCacheAge(seconds) {
  if (typeof seconds !== 'number' || Number.isNaN(seconds) || seconds <= 0) return 'Live upstream check';
  if (seconds < 60) return `Cached (${Math.round(seconds)}s old)`;
  if (seconds < 3600) return `Cached (${Math.round(seconds / 60)}m old)`;
  return `Cached (${(seconds / 3600).toFixed(1)}h old)`;
}

export function shortDigest(sha256, prefixLen = 12) {
  if (!sha256 || typeof sha256 !== 'string') return '—';
  return sha256.length > prefixLen ? `${sha256.slice(0, prefixLen)}…` : sha256;
}

export function isSafeHttpUrl(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function formatSourceLinkLabel(url) {
  if (!isSafeHttpUrl(url)) return 'External Reference';
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    if (host === 'osv.dev') {
      const id = parsed.pathname.split('/').filter(Boolean).pop();
      return id ? `OSV Advisory (${id})` : 'OSV Vulnerability Record';
    }
    if (host === 'registry.npmjs.org') return 'npm Registry Metadata';
    if (host === 'pypi.org') return 'PyPI Project Metadata';
    if (host === 'nvd.nist.gov') {
      const id = parsed.pathname.split('/').filter(Boolean).pop();
      return id ? `NVD (${id})` : 'National Vulnerability Database';
    }
    if (host === 'github.com') {
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.includes('advisories')) {
        return `GitHub Advisory (${parts[parts.length - 1]})`;
      }
      if (parts.length >= 2) return `GitHub (${parts[0]}/${parts[1]})`;
      return 'GitHub Reference';
    }
    if (host === 'snyk.io') return 'Snyk Vulnerability Reference';
    if (host === 'access.redhat.com' || host === 'security.access.redhat.com') return 'Red Hat Security Errata';
    return `${host} Reference`;
  } catch {
    return 'External Reference';
  }
}

export function parseCsvRows(csvText) {
  if (!csvText || typeof csvText !== 'string') return { headers: [], rows: [] };
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i += 1) {
    const ch = csvText[i];
    const next = csvText[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  const [headers = [], ...dataRows] = rows;
  return { headers, rows: dataRows };
}
