import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { getDashboard, getHistory, getProfile } from '@/api/account';

export function useHistory(filters = {}) {
  const { user } = useAuth();
  return useQuery({ queryKey: ['history', user?.id, filters], queryFn: () => getHistory(filters), enabled: Boolean(user), staleTime: 0 });
}
export function useDashboard() {
  const { user } = useAuth();
  return useQuery({ queryKey: ['dashboard', user?.id], queryFn: getDashboard, enabled: Boolean(user), staleTime: 0 });
}
export function useProfile() {
  const { user } = useAuth();
  return useQuery({ queryKey: ['profile', user?.id], queryFn: getProfile, enabled: Boolean(user) });
}
