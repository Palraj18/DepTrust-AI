import { apiRequest } from './client';

export async function getHistory({ limit = 20, offset = 0, q = '', source = '', category = '' } = {}) {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset), q, source, category });
  return (await apiRequest(`/api/v1/scans?${params}`)).data;
}
export async function getDashboard() { return (await apiRequest('/api/v1/dashboard')).data; }
export async function getProfile() { return (await apiRequest('/api/v1/account/profile')).data; }
export async function updateProfile(payload) {
  return (await apiRequest('/api/v1/account/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })).data;
}
export async function deleteScan(scanId) {
  return (await apiRequest(`/api/v1/scans/${encodeURIComponent(scanId)}`, { method: 'DELETE' })).data;
}
export async function retrySaveScan(scanId) {
  return (await apiRequest(`/api/v1/scans/${encodeURIComponent(scanId)}/save`, { method: 'POST' })).data;
}
