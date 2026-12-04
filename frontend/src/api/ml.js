import { apiRequest } from './client';
export async function fetchModelOverview() {
  const [info, evaluation, importance] = await Promise.all(['/info', '/evaluation', '/importance'].map(async (path) => (await apiRequest(`/api/v1/ml${path}`)).data));
  return { info, evaluation, importance };
}
export async function explainPackage(body) {
  return (await apiRequest('/api/v1/ml/explain', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).data;
}
