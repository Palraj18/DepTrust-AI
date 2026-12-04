import { useContext } from 'react';
import { ScanSessionContext } from '@/context/contextStore';

export function useScanSession() {
  const ctx = useContext(ScanSessionContext);
  if (!ctx) throw new Error('useScanSession must be used inside ScanSessionProvider');
  return ctx;
}
