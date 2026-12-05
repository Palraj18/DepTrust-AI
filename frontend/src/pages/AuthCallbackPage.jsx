import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, ShieldCheck } from 'lucide-react';
import { exchangeAuthCode, getSupabaseClient, safeNext } from '@/auth/supabase';
import { DepTrustLogo } from '@/components/brand/DepTrustLogo';
import { Alert } from '@/components/ui/Alert';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const [params] = useState(() => new URLSearchParams(window.location.search));
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    const code = params.get('code');
    window.history.replaceState({}, '', '/auth/callback');
    if (!code || !getSupabaseClient()) {
      queueMicrotask(() => {
        if (active) {
          setError('This link is incomplete or the account connection is not configured. Request a new email link.');
        }
      });
    } else {
      exchangeAuthCode(code)
        .then(({ error: failure }) => {
          if (!active) return;
          if (failure) {
            setError('This email link is invalid or expired. Request a new link in the same browser.');
          } else {
            navigate(safeNext(params.get('next')), { replace: true });
          }
        })
        .catch(() => {
          if (active) setError('The email link could not be verified. Please try again.');
        });
    }
    return () => {
      active = false;
    };
  }, [navigate, params]);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[var(--bg-canvas)] bg-spectral-mesh px-4 py-16 text-[var(--text-primary)]">
      <div className="noise-overlay pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="relative z-10 mx-auto max-w-md space-y-6">
        <Link to="/" className="inline-flex">
          <DepTrustLogo size={32} />
        </Link>
        <Card liquid beam>
          <CardHeader>
            <div className="mb-2 inline-flex w-fit rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--accent-soft)] p-2.5 text-[var(--accent-primary)]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <CardTitle className="font-editorial text-xl">Account Verification</CardTitle>
          </CardHeader>
          <CardContent>
            {error ? (
              <Alert variant="error" title="Email link unavailable">
                {error}
                <p className="mt-3">
                  <Link to="/auth/login" className="font-medium underline">
                    Return to sign in
                  </Link>
                </p>
              </Alert>
            ) : (
              <div role="status" className="flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-sm text-[var(--text-secondary)]">
                <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                <span>Verifying your email link…</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
