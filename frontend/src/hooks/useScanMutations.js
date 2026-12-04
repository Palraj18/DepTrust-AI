import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import {
  getScanReport,
  scanManifestContent,
  scanManualPackages,
  scanUploadedManifest,
} from '@/api/scans';
import { useScanSession } from '@/hooks/useScanSession';

export function useManualScanMutation(background = false) {
  const { addScanReport } = useScanSession();
  const invalidate = useInvalidateSavedScans();
  return useMutation({
    mutationFn: (body) => scanManualPackages(body, { background }),
    onSuccess: ({ report }) => { if (!report.job_id) addScanReport(report); invalidate(); },
  });
}

export function useManifestScanMutation(background = false) {
  const { addScanReport } = useScanSession();
  const invalidate = useInvalidateSavedScans();
  return useMutation({
    mutationFn: (body) => scanManifestContent(body, { background }),
    onSuccess: ({ report }) => { if (!report.job_id) addScanReport(report); invalidate(); },
  });
}

export function useUploadScanMutation(background = false) {
  const { addScanReport } = useScanSession();
  const invalidate = useInvalidateSavedScans();
  return useMutation({
    mutationFn: (body) => scanUploadedManifest(body, { background }),
    onSuccess: ({ report }) => { if (!report.job_id) addScanReport(report); invalidate(); },
  });
}

function useInvalidateSavedScans() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['history', user?.id] });
    queryClient.invalidateQueries({ queryKey: ['dashboard', user?.id] });
    queryClient.invalidateQueries({ queryKey: ['jobs', user?.id] });
  };
}

export function useFetchReportMutation() {
  const { addScanReport } = useScanSession();
  return useMutation({
    mutationFn: getScanReport,
    onSuccess: ({ report }) => addScanReport(report),
  });
}
