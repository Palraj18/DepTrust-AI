import { useCallback, useMemo, useState } from 'react';
import { ScanSessionContext } from '@/context/contextStore';

/**
 * Ephemeral in-memory session storage for ScanReport objects.
 * Intentionally does NOT write sensitive manifest/scan contents to localStorage or sessionStorage.
 */
export function ScanSessionProvider({ children }) {
  const [scans, setScans] = useState([]);
  const [activeScanId, setActiveScanId] = useState(null);

  const addScanReport = useCallback((report) => {
    if (!report || !report.scan_id) return;
    setScans((prev) => {
      const filtered = prev.filter((item) => item.scan_id !== report.scan_id);
      return [report, ...filtered].slice(0, 32);
    });
    setActiveScanId(report.scan_id);
  }, []);

  const getScanById = useCallback(
    (scanId) => scans.find((s) => s.scan_id === scanId) || null,
    [scans]
  );

  const clearSessionHistory = useCallback(() => {
    setScans([]);
    setActiveScanId(null);
  }, []);
  const removeScanReport = useCallback((id) => {
    setScans((previous) => previous.filter((scan) => scan.scan_id !== id));
    setActiveScanId((previous) => previous === id ? null : previous);
  }, []);

  const activeReport = useMemo(() => {
    if (!scans.length) return null;
    if (activeScanId) {
      const match = scans.find((s) => s.scan_id === activeScanId);
      if (match) return match;
    }
    return scans[0];
  }, [scans, activeScanId]);

  const value = useMemo(
    () => ({
      scans,
      activeScanId,
      activeReport,
      addScanReport,
      setActiveScanId,
      getScanById,
      clearSessionHistory,
      removeScanReport,
    }),
    [scans, activeScanId, activeReport, addScanReport, getScanById, clearSessionHistory, removeScanReport]
  );

  return <ScanSessionContext.Provider value={value}>{children}</ScanSessionContext.Provider>;
}
