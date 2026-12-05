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
  const [providerError] = useState(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    return params.get('error') || params.get('error_code') || hash.get('error') || hash.get('error_code');
  });
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    const code = params.get('code');
    window.history.replaceState({}, '', '/auth/callback');
    if (providerError) {
      queueMicrotask(() => {
        if (active) setError(providerError === 'access_denied'
          ? 'Google sign-in was cancelled or permission was not granted. You can try again or continue with email.'
          : 'Authentication could not be completed. Please try again or continue with email.');
      });
    } else if (!code || !getSupabaseClient()) {
      queueMicrotask(() => {
        if (active) {
          setError('This sign-in link is incomplete or the account connection is not configured. Return to sign in and try again.');
        }
      });
    } else {
      exchangeAuthCode(code)
        .then(({ error: failure }) => {
          if (!active) return;
          if (failure) {
            setError('This sign-in or email link is invalid or expired. Start again in the same browser that requested it.');
          } else {
            navigate(safeNext(params.get('next')), { replace: true });
          }
        })
        .catch(() => {
          if (active) setError('The sign-in link could not be verified. Please try again.');
        });
    }
    return () => {
      active = false;
    };
  }, [navigate, params, providerError]);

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
            <CardTitle className="font-display text-xl">Account Verification</CardTitle>
          </CardHeader>
          <CardContent>
            {error ? (
              <Alert variant="error" title="Authentication unavailable">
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
                <span>Completing secure sign-in…</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
