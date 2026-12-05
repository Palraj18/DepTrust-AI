import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { ThemeProvider } from '@/context/ThemeContext';
import { ScanSessionProvider } from '@/context/ScanSessionContext';
import { AuthProvider } from '@/context/AuthContext';
import { useAuth } from '@/hooks/useAuth';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useTheme } from '@/hooks/useTheme';
import { AppShell } from '@/components/layout/AppShell';
import { ScrollToTop } from '@/components/layout/ScrollToTop';
import { PageLoader } from '@/components/ui/Skeleton';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { ToastProvider } from '@/components/ui/Toast';

const AdminPage = lazy(() => import('@/pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const LandingPage = lazy(() =>
  import('@/pages/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const ScannerPage = lazy(() =>
  import('@/pages/ScannerPage').then((m) => ({ default: m.ScannerPage }))
);
const ScanResultsPage = lazy(() =>
  import('@/pages/ScanResultsPage').then((m) => ({ default: m.ScanResultsPage }))
);
const ExplainabilityPage = lazy(() =>
  import('@/pages/ExplainabilityPage').then((m) => ({ default: m.ExplainabilityPage }))
);
const VulnerabilitiesPage = lazy(() =>
  import('@/pages/VulnerabilitiesPage').then((m) => ({ default: m.VulnerabilitiesPage }))
);
const HistoryPage = lazy(() =>
  import('@/pages/HistoryPage').then((m) => ({ default: m.HistoryPage }))
);
const ReportsPage = lazy(() =>
  import('@/pages/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const ResearchAnalyticsPage = lazy(() =>
  import('@/pages/ResearchAnalyticsPage').then((m) => ({ default: m.ResearchAnalyticsPage }))
);
const HelpGuidePage = lazy(() =>
  import('@/pages/HelpGuidePage').then((m) => ({ default: m.HelpGuidePage }))
);
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const AuthPage = lazy(() =>
  import('@/pages/AuthPage').then((m) => ({ default: m.AuthPage }))
);
const AuthCallbackPage = lazy(() =>
  import('@/pages/AuthCallbackPage').then((m) => ({ default: m.AuthCallbackPage }))
);
const AccountPage = lazy(() =>
  import('@/pages/AccountPage').then((m) => ({ default: m.AccountPage }))
);
const JobExplanationPage = lazy(() =>
  import('@/pages/JobExplanationPage').then((m) => ({ default: m.JobExplanationPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function AppRoutes() {
  const { reducedMotion } = useTheme();
  return (
    <MotionConfig reducedMotion={reducedMotion === 'always' ? 'always' : 'user'}>
      <BrowserRouter>
        <ScrollToTop />
        <Suspense fallback={<div className="mx-auto max-w-6xl p-6"><PageLoader /></div>}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/auth" element={<Navigate to="/auth/login" replace />} />
            <Route path="/auth/login" element={<AuthPage key="login" mode="login" />} />
            <Route path="/auth/register" element={<AuthPage key="register" mode="register" />} />
            <Route path="/auth/forgot-password" element={<AuthPage key="forgot" mode="forgot" />} />
            <Route path="/reset-password" element={<AuthPage key="reset" mode="reset" />} />
            <Route path="/auth/callback" element={<AuthCallbackPage />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<AppShell />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="/scanner" element={<ScannerPage />} />
                <Route path="/results" element={<ScanResultsPage />} />
                <Route path="/results/:scanId" element={<ScanResultsPage />} />
                <Route path="/explainability" element={<ExplainabilityPage />} />
                <Route path="/jobs/:jobId/explanation" element={<JobExplanationPage />} />
                <Route path="/vulnerabilities" element={<VulnerabilitiesPage />} />
                <Route path="/history" element={<HistoryPage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/account" element={<AccountPage />} />
              </Route>
            </Route>
            <Route element={<AppShell />}>
              <Route path="/help" element={<HelpGuidePage />} />
              <Route path="/research" element={<ResearchAnalyticsPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <ToastProvider>
            <AuthProvider>
              <AccountScanSession>
                <AppRoutes />
              </AccountScanSession>
            </AuthProvider>
          </ToastProvider>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

function AccountScanSession({ children }) {
  const { user } = useAuth();
  return <ScanSessionProvider key={user?.id || 'signed-out'}>{children}</ScanSessionProvider>;
}
