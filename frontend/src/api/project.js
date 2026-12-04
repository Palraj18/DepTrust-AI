import { apiRequest } from './client';

export async function downloadSbom(id) {
  const { data } = await apiRequest(`/api/v1/scans/${encodeURIComponent(id)}/sbom.json`);
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/vnd.cyclonedx+json' }));
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = `deptrust-${id}.cdx.json`; anchor.click(); URL.revokeObjectURL(url);
}
