import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { exchangeAuthCode, getSupabaseClient, safeNext } from '@/auth/supabase';
import { Alert } from '@/components/ui/Alert';

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const [params] = useState(() => new URLSearchParams(window.location.search));
  const [error, setError] = useState(null);
  useEffect(() => {
    let active = true;
    const code = params.get('code');
    window.history.replaceState({}, '', '/auth/callback');
    if (!code || !getSupabaseClient()) {
      queueMicrotask(() => { if (active) setError('This link is incomplete or the account connection is not configured. Request a new email link.'); });
    } else {
      exchangeAuthCode(code).then(({ error: failure }) => {
        if (!active) return;
        if (failure) setError('This email link is invalid or expired. Request a new link in the same browser.');
        else navigate(safeNext(params.get('next')), { replace: true });
      }).catch(() => { if (active) setError('The email link could not be verified. Please try again.'); });
    }
    return () => { active = false; };
  }, [navigate, params]);
  return <main className="mx-auto max-w-lg px-4 py-16">{error ? <Alert variant="error" title="Email link unavailable">{error}<p className="mt-3"><Link to="/auth/login" className="underline">Return to sign in</Link></p></Alert> : <p role="status">Verifying your email link…</p>}</main>;
}
