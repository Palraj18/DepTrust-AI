import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { KeyRound, UserRound } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useProfile } from '@/hooks/useAccountQueries';
import { useTheme } from '@/hooks/useTheme';
import { updateProfile } from '@/api/account';
import { authErrorMessage } from '@/auth/supabase';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { PageLoader } from '@/components/ui/Skeleton';
import { useToast } from '@/hooks/useToast';

function ProfileForm({ profile }) {
  const { user } = useAuth();
  const { theme, density, reducedMotion, setTheme, setDensity, setReducedMotion } = useTheme();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [name, setName] = useState(profile.display_name || '');
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);

  const save = async (event) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      await updateProfile({
        display_name: name,
        preferences: { theme, density, reduced_motion: reducedMotion },
      });
      await queryClient.invalidateQueries({ queryKey: ['profile', user.id] });
      setMessage('Your profile and current display preferences have been saved.');
      notify('Profile preferences saved', { tone: 'success' });
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  };

  const restore = () => {
    if (profile.preferences?.theme) setTheme(profile.preferences.theme);
    if (profile.preferences?.density) setDensity(profile.preferences.density);
    if (profile.preferences?.reduced_motion) setReducedMotion(profile.preferences.reduced_motion);
    setMessage('Your saved display preferences have been applied.');
    notify('Saved preferences applied', { tone: 'info' });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2 text-[var(--accent-primary)]">
          <UserRound className="h-4 w-4" aria-hidden="true" />
          <CardTitle>Your profile</CardTitle>
        </div>
        <CardDescription>Only you can access or change these details.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="space-y-4">
          <div>
            <label htmlFor="profile-email" className="mb-1.5 block text-xs font-semibold">
              Verified email
            </label>
            <Input id="profile-email" value={user.email} readOnly className="font-mono text-xs opacity-80" />
          </div>
          <div>
            <label htmlFor="profile-name" className="mb-1.5 block text-xs font-semibold">
              Display name
            </label>
            <Input
              id="profile-name"
              autoComplete="nickname"
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          {error && (
            <Alert variant="error" title="Profile not saved">
              {error}
            </Alert>
          )}
          {message && (
            <Alert variant="success" title="Profile updated">
              {message}
            </Alert>
          )}
          <div className="flex flex-wrap gap-2">
            <Button disabled={pending} type="submit">
              {pending ? 'Savingâ€¦' : 'Save profile & preferences'}
            </Button>
            <Button variant="outline" type="button" onClick={restore}>
              Use saved preferences
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export function AccountPage() {
  const { client, user } = useAuth();
  const profile = useProfile();
  const { notify } = useToast();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const changePassword = async (event) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    if (password.length < 12 || password !== confirm) {
      setError('Use at least 12 characters and make sure both new passwords match.');
      return;
    }
    setPending(true);
    try {
      const verified = await client.auth.signInWithPassword({
        email: user.email,
        password: current,
      });
      if (verified.error) throw verified.error;
      const updated = await client.auth.updateUser({ password });
      if (updated.error) throw updated.error;
      setCurrent('');
      setPassword('');
      setConfirm('');
      setSuccess('Your password has been changed.');
      notify('Password updated', { tone: 'success' });
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-editorial text-2xl sm:text-4xl font-extrabold tracking-tight">My account</h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
          Manage your profile, display preferences and password.
        </p>
      </div>

      {profile.isLoading ? (
        <PageLoader />
      ) : profile.isError ? (
        <Alert
          variant="error"
          title="Profile unavailable"
          action={<Button onClick={() => profile.refetch()}>Retry</Button>}
        >
          {profile.error.message}
        </Alert>
      ) : (
        profile.data && <ProfileForm key={user.id} profile={profile.data} />
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 text-[var(--accent-primary)]">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <CardTitle>Change password</CardTitle>
          </div>
          <CardDescription>Your password goes directly to Supabase Auth.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={changePassword} className="space-y-4">
            <div>
              <label htmlFor="current-password" className="mb-1.5 block text-xs font-semibold">
                Current password
              </label>
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                value={current}
                required
                onChange={(e) => setCurrent(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="new-password" className="mb-1.5 block text-xs font-semibold">
                New password
              </label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                value={password}
                required
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="confirm-password" className="mb-1.5 block text-xs font-semibold">
                Confirm new password
              </label>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                value={confirm}
                required
                onChange={(e) => setConfirm(e.target.value)}
              />
            </div>
            {error && (
              <Alert variant="error" title="Password not changed">
                {error}
              </Alert>
            )}
            {success && (
              <Alert variant="success" title="Password updated">
                {success}
              </Alert>
            )}
            <Button type="submit" disabled={pending}>
              {pending ? 'Updatingâ€¦' : 'Change password'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
