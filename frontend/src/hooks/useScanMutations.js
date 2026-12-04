import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import {
  getScanReport,
  scanManifestContent,
  scanManualPackages,
  scanUploadedManifest,
} from '@/api/scans';
import { useScanSession } from '@/hooks/useScanSession';

export function useManualScanMutation() {
  const { addScanReport } = useScanSession();
  const invalidate = useInvalidateSavedScans();
  return useMutation({
    mutationFn: scanManualPackages,
    onSuccess: ({ report }) => { addScanReport(report); invalidate(); },
  });
}

export function useManifestScanMutation() {
  const { addScanReport } = useScanSession();
  const invalidate = useInvalidateSavedScans();
  return useMutation({
    mutationFn: scanManifestContent,
    onSuccess: ({ report }) => { addScanReport(report); invalidate(); },
  });
}

export function useUploadScanMutation() {
  const { addScanReport } = useScanSession();
  const invalidate = useInvalidateSavedScans();
  return useMutation({
    mutationFn: scanUploadedManifest,
    onSuccess: ({ report }) => { addScanReport(report); invalidate(); },
  });
}

function useInvalidateSavedScans() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['history', user?.id] });
    queryClient.invalidateQueries({ queryKey: ['dashboard', user?.id] });
  };
}

export function useFetchReportMutation() {
  const { addScanReport } = useScanSession();
  return useMutation({
    mutationFn: getScanReport,
    onSuccess: ({ report }) => addScanReport(report),
  });
}
