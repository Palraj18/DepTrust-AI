import { useQuery } from '@tanstack/react-query';
import { checkBackendHealth } from '@/api/scans';

export function useBackendHealth() {
  return useQuery({
    queryKey: ['backend-health'],
    queryFn: checkBackendHealth,
    refetchInterval: 30000,
    retry: 1,
    staleTime: 10000,
  });
}
