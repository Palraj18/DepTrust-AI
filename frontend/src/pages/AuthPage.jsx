import { useContext, useEffect, useState } from 'react';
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

const LABELS = {
  login: ['Welcome back', 'Sign in to your private dependency security workspace.', 'Sign in'],
  register: ['Create your account', 'Keep your dependency scans, SBOMs, and evidence reports together.', 'Create account'],
  forgot: ['Reset your password', 'We’ll send a secure recovery link to your verified email.', 'Send reset link'],
  reset: ['Choose a new password', 'Use a strong password of at least 12 characters.', 'Save new password'],
};

const STORY_POINTS = [
  'Private scan history, CycloneDX SBOMs, and background job queues isolated per account.',
  'Static parsing only—uploaded manifests and source snapshots are never executed.',
  'Authentication and passwords are handled directly by Supabase Auth.',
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
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [title, description, action] = LABELS[mode];

  useEffect(() => {
    if (['login', 'register'].includes(mode) && !loading && user) {
      navigate(safeNext(params.get('next')), { replace: true });
    }
  }, [loading, user, mode, navigate, params]);

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    if (!configured) return;
    if (['register', 'reset'].includes(mode) && (password.length < 12 || password !== confirmation)) {
      setError('Use at least 12 characters and make sure both passwords match.');
      return;
    }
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
      setPending(false);
    }
  };

  const resend = async () => {
    if (!email || !client) {
      setError('Enter your email address first.');
      return;
    }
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
      setPending(false);
    }
  };

  const passwordLongEnough = password.length >= 12;

  return (
    <main className="min-h-screen bg-[var(--bg-canvas)] bg-spatial-grid text-[var(--text-primary)] flex flex-col">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Link to="/" className="inline-flex">
          <DepTrustLogo size={32} />
        </Link>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link to="/research">Research</Link>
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

      <div className="mx-auto flex flex-1 w-full max-w-6xl items-center px-4 py-6 sm:px-6 lg:py-10">
        <div className="grid w-full gap-8 lg:grid-cols-12 lg:items-center">
          {/* Left Narrative Panel */}
          <div className="hidden lg:block lg:col-span-6 space-y-6 pr-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 px-3 py-1 text-xs text-[var(--text-secondary)]">
              <Lock className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
              <span>Private Evidence & Verification Workspace</span>
            </div>
            <h1 className="font-display text-3xl xl:text-4xl font-bold tracking-tight leading-tight">
              Dependency security built on{' '}
              <span className="text-cyan-700 dark:text-cyan-400">verifiable evidence.</span>
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-lg">
              Sign in to access your private scan history, durable background jobs, interactive
              dependency graphs, and genuine SHAP explanations.
            </p>
            <ul className="space-y-3 pt-1">
              {STORY_POINTS.map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Right Auth Card */}
          <div className="lg:col-span-6 mx-auto w-full max-w-md">
            <Card liquid className="shadow-xl">
              <CardHeader>
                <div className="mb-3 inline-flex w-fit rounded-xl border border-cyan-500/25 bg-cyan-500/10 p-2.5 text-cyan-700 dark:text-cyan-400">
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
                            <span className={passwordLongEnough ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                              {password.length}/12+ chars
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    <Button type="submit" size="lg" className="w-full" disabled={!configured || pending || loading}>
                      {pending ? 'Please wait…' : action}
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </form>
                )}

                <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--text-secondary)]">
                  {mode === 'login' && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link to="/auth/forgot-password" className="font-medium text-cyan-800 dark:text-cyan-400 hover:underline">
                        Forgot password?
                      </Link>
                      <button
                        type="button"
                        className="underline hover:text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
                        disabled={pending || !configured}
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
                    <Link to="/dashboard" className="inline-block font-medium text-cyan-800 dark:text-cyan-400 underline">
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
