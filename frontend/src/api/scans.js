import { apiRequest } from './client';

export async function checkBackendHealth() {
  const started = performance.now();
  const { data, requestId } = await apiRequest('/api/v1/health', {
    method: 'GET',
    timeoutMs: 4000,
  });
  return {
    ...data,
    latencyMs: Math.round(performance.now() - started),
    requestId,
  };
}

export async function scanManualPackages({ packages, strategy = 'hybrid', ai_generated_origin = false, scan_name }, { background = false } = {}) {
  const { data, requestId } = await apiRequest(background ? '/api/v1/jobs/manual' : '/api/v1/scans/packages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(background ? { 'Idempotency-Key': crypto.randomUUID() } : {}) },
    body: JSON.stringify({
      packages,
      strategy,
      scan_name,
      ai_generated_origin: Boolean(ai_generated_origin),
    }),
  });
  return { report: background ? { ...data, job_id: data.id } : data, requestId };
}

export async function scanManifestContent({ manifest_type, content, strategy = 'hybrid', ai_generated_origin = false, scan_name }, { background = false } = {}) {
  const { data, requestId } = await apiRequest(background ? '/api/v1/jobs/manifest' : '/api/v1/scans/manifests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(background ? { 'Idempotency-Key': crypto.randomUUID() } : {}) },
    body: JSON.stringify({
      manifest_type,
      content,
      strategy,
      scan_name,
      ai_generated_origin: Boolean(ai_generated_origin),
    }),
  });
  return { report: background ? { ...data, job_id: data.id } : data, requestId };
}

export async function scanUploadedManifest({ file, manifest_type, strategy = 'hybrid', ai_generated_origin = false, scan_name }, { background = false } = {}) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('manifest_type', manifest_type);
  formData.append('strategy', strategy);
  if (scan_name) formData.append('scan_name', scan_name);
  formData.append('ai_generated_origin', String(Boolean(ai_generated_origin)));

  const { data, requestId } = await apiRequest(background ? '/api/v1/jobs/manifest-upload' : '/api/v1/scans/uploads', {
    method: 'POST',
    body: formData,
  });
  return { report: background ? { ...data, job_id: data.id } : data, requestId };
}

export async function getScanReport(scanId) {
  const { data, requestId } = await apiRequest(`/api/v1/scans/${encodeURIComponent(scanId)}`, {
    method: 'GET',
  });
  return { report: data, requestId };
}

export async function fetchReportJson(scanId) {
  const { data, requestId } = await apiRequest(`/api/v1/scans/${encodeURIComponent(scanId)}/report.json`, {
    method: 'GET',
    responseType: 'text',
  });
  return { rawText: data, requestId };
}

export async function fetchReportCsv(scanId) {
  const { data, requestId } = await apiRequest(`/api/v1/scans/${encodeURIComponent(scanId)}/report.csv`, {
    method: 'GET',
    responseType: 'text',
  });
  return { rawText: data, requestId };
}
