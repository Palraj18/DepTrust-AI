import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { authErrorMessage, authRedirect, safeNext } from '@/auth/supabase';
import { DepTrustLogo } from '@/components/brand/DepTrustLogo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';

const LABELS = { login: ['Welcome back', 'Sign in to your private workspace.', 'Sign in'],
  register: ['Create your account', 'Keep your dependency scans and reports together.', 'Create account'],
  forgot: ['Reset your password', 'We’ll send a secure link to your email.', 'Send reset link'],
  reset: ['Choose a new password', 'Use a strong password you do not use elsewhere.', 'Save new password'] };

export function AuthPage({ mode = 'login' }) {
  const { client, configured, loading, user, error: sessionError } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [title, description, action] = LABELS[mode];
  useEffect(() => {
    if (['login', 'register'].includes(mode) && !loading && user) navigate(safeNext(params.get('next')), { replace: true });
  }, [loading, user, mode, navigate, params]);
  const submit = async (event) => {
    event.preventDefault(); setError(null); setSuccess(null);
    if (!configured) return;
    if (['register', 'reset'].includes(mode) && (password.length < 12 || password !== confirmation)) {
      setError('Use at least 12 characters and make sure both passwords match.'); return;
    }
    setPending(true);
    try {
      let response;
      if (mode === 'login') response = await client.auth.signInWithPassword({ email, password });
      if (mode === 'register') response = await client.auth.signUp({ email, password, options: { emailRedirectTo: authRedirect() } });
      if (mode === 'forgot') response = await client.auth.resetPasswordForEmail(email, { redirectTo: authRedirect('/reset-password') });
      if (mode === 'reset') response = await client.auth.updateUser({ password });
      if (response.error) throw response.error;
      setPassword(''); setConfirmation('');
      if (mode === 'login' || (mode === 'register' && response.data?.session)) setSuccess('Verifying your session?');
      else if (mode === 'register') setSuccess('Check your inbox to verify your email, then return here to sign in.');
      else if (mode === 'forgot') setSuccess('If an account exists for this address, a reset link has been sent. Open it in this browser.');
      else setSuccess('Your password has been updated. You can return to your workspace.');
    } catch (err) { setError(authErrorMessage(err)); }
    finally { setPending(false); }
  };
  const resend = async () => {
    if (!email || !client) { setError('Enter your email address first.'); return; }
    setPending(true); setError(null);
    try {
      const { error: failure } = await client.auth.resend({ type: 'signup', email, options: { emailRedirectTo: authRedirect() } });
      if (failure) throw failure;
      setSuccess('If verification is needed for this address, a new email has been sent.');
    } catch (err) { setError(authErrorMessage(err)); }
    finally { setPending(false); }
  };
  return <main className="min-h-screen bg-[var(--bg-canvas)] px-4 py-10 text-[var(--text-primary)]">
    <div className="mx-auto max-w-md space-y-7">
      <Link to="/" className="inline-flex"><DepTrustLogo size={34} /></Link>
      <Card className="surface-glass">
        <CardHeader><div className="mb-3 inline-flex w-fit rounded-xl bg-cyan-500/10 p-3 text-cyan-500"><ShieldCheck /></div>
          <CardTitle className="font-display text-2xl">{title}</CardTitle><CardDescription>{description}</CardDescription></CardHeader>
        <CardContent className="space-y-5">
          {!configured && <Alert variant="warning" title="Account connection needs setup">The application’s account connection has not been configured on this computer. See the local setup guide before signing in.</Alert>}
          {(error || sessionError) && <Alert variant="error" title="Please try again">{error || sessionError}</Alert>}
          {success && <Alert title="Check your account" variant="info">{success}</Alert>}
          {mode === 'reset' && !loading && !user ? <Alert variant="warning" title="Open your reset email">Use the secure email link in this browser to choose a new password. <Link to="/auth/forgot-password" className="underline">Request a new link</Link>.</Alert> :
            <form onSubmit={submit} className="space-y-4">
              {mode !== 'reset' && <div className="space-y-1.5"><label htmlFor="auth-email" className="text-sm font-medium">Email address</label><Input id="auth-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} /></div>}
              {mode !== 'forgot' && <div className="space-y-1.5"><label htmlFor="auth-password" className="text-sm font-medium">{mode === 'reset' ? 'New password' : 'Password'}</label><Input id="auth-password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'login' ? 1 : 12} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} /></div>}
              {['register', 'reset'].includes(mode) && <div className="space-y-1.5"><label htmlFor="auth-confirm" className="text-sm font-medium">Confirm password</label><Input id="auth-confirm" type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} /><p className="text-xs text-[var(--text-muted)]">At least 12 characters.</p></div>}
              <Button type="submit" className="w-full" disabled={!configured || pending || loading}>{pending ? 'Please wait…' : action}<ArrowRight className="h-4 w-4" /></Button>
            </form>}
          <div className="space-y-2 text-sm text-[var(--text-secondary)]">
            {mode === 'login' && <><p><Link to="/auth/forgot-password" className="text-cyan-800 dark:text-cyan-400">Forgot password?</Link></p><p>New here? <Link to="/auth/register" className="underline">Create an account</Link></p><button type="button" className="text-xs underline" disabled={pending || !configured} onClick={resend}>Resend verification email</button></>}
            {mode !== 'login' && <p><Link to="/auth/login" className="underline">Back to sign in</Link></p>}
            {success && mode === 'reset' && <Link to="/dashboard" className="inline-block underline">Return to workspace</Link>}
          </div>
        </CardContent>
      </Card>
      <p className="text-center text-xs text-[var(--text-muted)]">Your password is managed by Supabase Auth. DepTrust never stores it.</p>
    </div>
  </main>;
}
