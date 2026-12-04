import { apiRequest } from './client';
export async function fetchResearchSummary() {
  const { data } = await apiRequest('/api/v1/research');
  return data;
}
