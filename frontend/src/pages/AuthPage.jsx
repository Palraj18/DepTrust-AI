import { useContext, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { ThemeContext } from '@/context/contextStore';
import { authErrorMessage, authRedirect, safeNext } from '@/auth/supabase';
import { DepTrustLogo } from '@/components/brand/DepTrustLogo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';

const LABELS = {
  login: ['Welcome back', 'Sign in to your private dependency security workspace.', 'Sign in'],
  register: ['Create your account', 'Keep your dependency scans, SBOMs, and evidence reports together.', 'Create account'],
  forgot: ['Reset your password', 'We’ll send a secure recovery link to your verified email.', 'Send reset link'],
  reset: ['Choose a new password', 'Use a strong password of at least 12 characters.', 'Save new password'],
};

const STORY_POINTS = [
  {
    code: '01',
    text: 'Private scan history, CycloneDX SBOMs, and background job queues isolated per account.',
  },
  {
    code: '02',
    text: 'Static parsing only—uploaded manifests and source snapshots are never executed.',
  },
  {
    code: '03',
    text: 'Authentication and credentials are managed directly by Supabase Auth.',
  },
];

export function AuthPage({ mode = 'login' }) {
  const { client, configured, loading, user, error: sessionError } = useAuth();
  const themeCtx = useContext(ThemeContext);
  const resolvedTheme = themeCtx?.resolvedTheme || 'dark';
  const toggleTheme = themeCtx?.toggleTheme || (() => {});
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [googlePending, setGooglePending] = useState(false);
  const requestPending = useRef(false);
  const busy = pending || googlePending;
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [title, description, action] = LABELS[mode];

  useEffect(() => {
    if (['login', 'register'].includes(mode) && !loading && user) {
      navigate(safeNext(params.get('next')), { replace: true });
    }
  }, [loading, user, mode, navigate, params]);

  useEffect(() => {
    // A user can return from Google's account chooser with the browser Back action.
    const restore = () => { requestPending.current = false; setGooglePending(false); };
    window.addEventListener('pageshow', restore);
    return () => window.removeEventListener('pageshow', restore);
  }, []);

  const continueWithGoogle = async () => {
    if (!configured || loading || requestPending.current) return;
    requestPending.current = true;
    setGooglePending(true);
    setError(null);
    setSuccess(null);
    try {
      const { error: failure } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: {
          // Use the exact existing allowlisted callback; Google returns to Overview.
          redirectTo: authRedirect(),
          scopes: 'openid email profile',
          queryParams: { prompt: 'select_account' },
        },
      });
      if (failure) throw failure;
      // The SDK navigates away. Keep the guard until navigation or pageshow.
    } catch {
      setError('Google sign-in could not be started. Please try again or continue with email.');
      requestPending.current = false;
      setGooglePending(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (requestPending.current) return;
    setError(null);
    setSuccess(null);
    if (!configured) return;
    if (['register', 'reset'].includes(mode) && (password.length < 12 || password !== confirmation)) {
      setError('Use at least 12 characters and make sure both passwords match.');
      return;
    }
    requestPending.current = true;
    setPending(true);
    try {
      let response;
      if (mode === 'login') response = await client.auth.signInWithPassword({ email, password });
      if (mode === 'register') {
        response = await client.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: authRedirect() },
        });
      }
      if (mode === 'forgot') {
        response = await client.auth.resetPasswordForEmail(email, {
          redirectTo: authRedirect('/reset-password'),
        });
      }
      if (mode === 'reset') response = await client.auth.updateUser({ password });
      if (response.error) throw response.error;
      setPassword('');
      setConfirmation('');
      if (mode === 'login' || (mode === 'register' && response.data?.session)) {
        setSuccess('Verifying your session…');
      } else if (mode === 'register') {
        setSuccess('Check your inbox to verify your email, then return here to sign in.');
      } else if (mode === 'forgot') {
        setSuccess('If an account exists for this address, a reset link has been sent. Open it in this browser.');
      } else {
        setSuccess('Your password has been updated. You can return to your workspace.');
      }
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      requestPending.current = false;
      setPending(false);
    }
  };

  const resend = async () => {
    if (requestPending.current) return;
    if (!email || !client) {
      setError('Enter your email address first.');
      return;
    }
    requestPending.current = true;
    setPending(true);
    setError(null);
    try {
      const { error: failure } = await client.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: authRedirect() },
      });
      if (failure) throw failure;
      setSuccess('If verification is needed for this address, a new email has been sent.');
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      requestPending.current = false;
      setPending(false);
    }
  };

  const passwordLongEnough = password.length >= 12;

  return (
    <main className="relative min-h-screen overflow-hidden bg-[var(--bg-canvas)] bg-spectral-mesh text-[var(--text-primary)] flex flex-col">
      <div className="noise-overlay pointer-events-none absolute inset-0" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Link to="/" className="inline-flex">
          <DepTrustLogo size={32} />
          <span className="sr-only">DepTrust AI home</span>
        </Link>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link to="/research">Research</Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link to="/help">Guide</Link>
          </Button>
          {themeCtx && (
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
            >
              {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          )}
        </div>
      </div>

      <div className="relative z-10 mx-auto flex flex-1 w-full max-w-6xl items-center px-4 py-6 sm:px-6 lg:py-10">
        <div className="grid w-full gap-10 lg:grid-cols-12 lg:items-center">
          {/* Architectural Editorial Left Panel */}
          <div className="hidden lg:block lg:col-span-6 space-y-6 pr-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-primary)]/30 bg-[var(--bg-surface)]/80 px-3.5 py-1.5 text-xs text-[var(--text-secondary)] backdrop-blur-md">
              <Lock className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Private Evidence & Verification Workspace</span>
            </div>
            <h1 className="font-display text-4xl xl:text-5xl font-extrabold tracking-tight leading-[1.03]">
              Dependency security built on{' '}
              <span className="bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-ice)] bg-clip-text text-transparent">
                verifiable evidence.
              </span>
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-lg">
              Sign in to access your private scan history, durable background jobs, interactive
              dependency graphs, and genuine SHAP explanations.
            </p>
            <div className="space-y-3 pt-2">
              {STORY_POINTS.map((point) => (
                <div
                  key={point.code}
                  className="flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/65 p-3.5 backdrop-blur-md"
                >
                  <span className="font-mono text-[11px] font-bold text-[var(--accent-primary)] mt-0.5">
                    {point.code}
                  </span>
                  <span className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {point.text}
                  </span>
                  <CheckCircle2 className="ml-auto h-4 w-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                </div>
              ))}
            </div>
          </div>

          {/* Right Spectral Liquid Glass Auth Card */}
          <div className="lg:col-span-6 mx-auto w-full max-w-md">
            <Card liquid beam className="shadow-2xl">
              <CardHeader>
                <div className="mb-3 inline-flex w-fit rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--accent-soft)] p-2.5 text-[var(--accent-primary)]">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <CardTitle className="font-display text-2xl">{title}</CardTitle>
                <CardDescription>{description}</CardDescription>
              </CardHeader>

              <CardContent className="space-y-5">
                {!configured && (
                  <Alert variant="warning" title="Account connection needs setup">
                    The application’s account connection has not been configured on this computer. See the local setup guide before signing in.
                  </Alert>
                )}
                {(error || sessionError) && (
                  <Alert variant="error" title="Please try again">
                    {error || sessionError}
                  </Alert>
                )}
                {success && (
                  <Alert title="Check your account" variant="info">
                    {success}
                  </Alert>
                )}

                {['login', 'register'].includes(mode) && (
                  <div className="space-y-5">
                    <GoogleSignInButton onClick={continueWithGoogle} pending={googlePending} disabled={busy || loading || !configured} />
                    <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
                      <span className="h-px flex-1 bg-[var(--border-subtle)]" aria-hidden="true" />
                      <span>or continue with email</span>
                      <span className="h-px flex-1 bg-[var(--border-subtle)]" aria-hidden="true" />
                    </div>
                  </div>
                )}

                {mode === 'reset' && !loading && !user ? (
                  <Alert variant="warning" title="Open your reset email">
                    Use the secure email link in this browser to choose a new password.{' '}
                    <Link to="/auth/forgot-password" className="underline">
                      Request a new link
                    </Link>
                    .
                  </Alert>
                ) : (
                  <form onSubmit={submit} className="space-y-4">
                    {mode !== 'reset' && (
                      <div className="space-y-1.5">
                        <label htmlFor="auth-email" className="text-xs font-semibold text-[var(--text-primary)]">
                          Email address
                        </label>
                        <Input
                          id="auth-email"
                          type="email"
                          autoComplete="email"
                          required
                          maxLength={254}
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@domain.com"
                        />
                      </div>
                    )}

                    {mode !== 'forgot' && (
                      <div className="space-y-1.5">
                        <label htmlFor="auth-password" className="text-xs font-semibold text-[var(--text-primary)]">
                          {mode === 'reset' ? 'New password' : 'Password'}
                        </label>
                        <div className="relative">
                          <Input
                            id="auth-password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                            required
                            minLength={mode === 'login' ? 1 : 12}
                            maxLength={128}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="pr-10"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>
                    )}

                    {['register', 'reset'].includes(mode) && (
                      <div className="space-y-1.5">
                        <label htmlFor="auth-confirm" className="text-xs font-semibold text-[var(--text-primary)]">
                          Confirm password
                        </label>
                        <Input
                          id="auth-confirm"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          minLength={12}
                          maxLength={128}
                          value={confirmation}
                          onChange={(e) => setConfirmation(e.target.value)}
                        />
                        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                          <span>At least 12 characters.</span>
                          {password.length > 0 && (
                            <span className={passwordLongEnough ? 'text-emerald-400' : 'text-amber-400'}>
                              {password.length}/12+ chars
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    <Button type="submit" size="lg" className="w-full" disabled={!configured || busy || loading}>
                      {pending ? 'Please wait…' : action}
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </form>
                )}

                <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--text-secondary)]">
                  {mode === 'login' && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link to="/auth/forgot-password" className="font-medium text-[var(--accent-primary)] hover:underline">
                        Forgot password?
                      </Link>
                      <button
                        type="button"
                        className="underline hover:text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
                        disabled={busy || !configured}
                        onClick={resend}
                      >
                        Resend verification email
                      </button>
                    </div>
                  )}
                  {mode === 'login' && (
                    <p>
                      New here?{' '}
                      <Link to="/auth/register" className="font-medium text-[var(--text-primary)] underline">
                        Create an account
                      </Link>
                    </p>
                  )}
                  {mode !== 'login' && (
                    <p>
                      <Link to="/auth/login" className="font-medium text-[var(--text-primary)] underline">
                        Back to sign in
                      </Link>
                    </p>
                  )}
                  {success && mode === 'reset' && (
                    <Link to="/dashboard" className="inline-block font-medium text-[var(--accent-primary)] underline">
                      Return to workspace
                    </Link>
                  )}
                </div>
              </CardContent>
            </Card>

            <p className="mt-4 text-center text-[11px] text-[var(--text-muted)]">
              Your password is managed by Supabase Auth. DepTrust never stores it.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
