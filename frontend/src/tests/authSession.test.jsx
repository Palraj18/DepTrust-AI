import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/context/AuthContext';
import { AuthContext } from '@/context/contextStore';
import { useAuth } from '@/hooks/useAuth';
import { AuthPage } from '@/pages/AuthPage';
import { safeNext } from '@/auth/supabase';
import { setAccessTokenProvider } from '@/api/client';

const mock = vi.hoisted(() => ({ listener: null, auth: { getSession: vi.fn(), getUser: vi.fn(),
  onAuthStateChange: vi.fn(), signOut: vi.fn(), signInWithPassword: vi.fn(), signUp: vi.fn(),
  resetPasswordForEmail: vi.fn(), updateUser: vi.fn() } }));
// Keep the client stable, as the production singleton is.
const client = { auth: mock.auth };
vi.mock('@/api/client', () => ({ setAccessTokenProvider: vi.fn() }));

const a = { id: 'account-a', email: 'a@example.test', email_confirmed_at: '2026-12-04' };
const b = { ...a, id: 'account-b', email: 'b@example.test' };
const session = (user) => ({ user, access_token: `test-${user.id}` });
function Probe() { const auth = useAuth(); return <><span>{auth.loading ? 'restoring' : auth.user?.id || 'signed out'}</span><button onClick={() => auth.signOut()}>Logout</button></>; }
function deferred() { let resolve; const promise = new Promise((r) => { resolve = r; }); return { promise, resolve }; }

beforeEach(() => {
  vi.clearAllMocks();
  mock.auth.getSession.mockResolvedValue({ data: { session: session(a) } });
  mock.auth.getUser.mockResolvedValue({ data: { user: a } });
  mock.auth.signOut.mockResolvedValue({ error: null });
  mock.auth.onAuthStateChange.mockImplementation((fn) => { mock.listener = fn; return { data: { subscription: { unsubscribe() {} } } }; });
});
afterEach(cleanup);

// Mock the singleton itself rather than returning a new client per render.
vi.mock('@/auth/supabase', async (original) => ({ ...await original(),
  getSupabaseClient: () => client, isAuthConfigured: () => true,
}));

function mountProvider() {
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={queries}><AuthProvider><Probe /></AuthProvider></QueryClientProvider>);
  return queries;
}

it('restores a confirmed server-validated session and clears private queries on logout', async () => {
  const queries = mountProvider();
  await screen.findByText('account-a');
  queries.setQueryData(['private'], { secretReport: true });
  await userEvent.click(screen.getByText('Logout'));
  await screen.findByText('signed out');
  expect(queries.getQueryData(['private'])).toBeUndefined();
  expect(mock.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
});

it('does not restore a stale account after a newer sign-in event', async () => {
  const initial = deferred();
  mock.auth.getSession.mockReturnValueOnce(initial.promise);
  mock.auth.getUser.mockResolvedValue({ data: { user: b } });
  mountProvider();
  await act(async () => mock.listener('SIGNED_IN', session(b)));
  await screen.findByText('account-b');
  await act(async () => initial.resolve({ data: { session: session(a) } }));
  expect(screen.getByText('account-b')).toBeInTheDocument();
});

it('does not resurrect an in-flight validation after sign-out', async () => {
  const lookup = deferred(); mock.auth.getUser.mockReturnValueOnce(lookup.promise);
  mountProvider();
  await waitFor(() => expect(mock.auth.getUser).toHaveBeenCalled());
  await act(async () => mock.listener('SIGNED_OUT', null));
  await act(async () => lookup.resolve({ data: { user: a } }));
  expect(screen.getByText('signed out')).toBeInTheDocument();
});

it('clears account A cached data before validating account B', async () => {
  const queries = mountProvider(); await screen.findByText('account-a');
  queries.setQueryData(['private'], { owner: a.id });
  const lookup = deferred(); mock.auth.getUser.mockReturnValueOnce(lookup.promise);
  await act(async () => mock.listener('SIGNED_IN', session(b)));
  expect(queries.getQueryData(['private'])).toBeUndefined();
  expect(screen.queryByText('account-a')).not.toBeInTheDocument();
  await act(async () => lookup.resolve({ data: { user: b } }));
  await screen.findByText('account-b');
});

it.each([null, { ...a, email_confirmed_at: null }, { ...a, is_anonymous: true }, b])('rejects an absent, unverified, anonymous or mismatched restored identity', async (user) => {
  mock.auth.getUser.mockResolvedValue({ data: { user } });
  mountProvider(); await screen.findByText('signed out');
});

function mountForm(mode) {
  render(<MemoryRouter><AuthContext.Provider value={{ client, configured: true, loading: false, user: a }}><AuthPage mode={mode} /></AuthContext.Provider></MemoryRouter>);
}
it('registers with email verification and never claims an unconfirmed account is signed in', async () => {
  mock.auth.signUp.mockResolvedValue({ data: { session: null }, error: null }); mountForm('register');
  await userEvent.type(screen.getByLabelText('Email address'), a.email);
  await userEvent.type(screen.getByLabelText('Password'), 'Long-enough-123');
  await userEvent.type(screen.getByLabelText('Confirm password'), 'Long-enough-123');
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
  await screen.findByText(/Check your inbox to verify/);
  expect(mock.auth.signUp).toHaveBeenCalledWith(expect.objectContaining({ email: a.email, options: { emailRedirectTo: expect.stringContaining('/auth/callback') } }));
});
it('requests a recovery link with a same-origin callback and generic success text', async () => {
  mock.auth.resetPasswordForEmail.mockResolvedValue({ error: null }); mountForm('forgot');
  await userEvent.type(screen.getByLabelText('Email address'), a.email);
  await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
  await screen.findByText(/If an account exists/);
  expect(mock.auth.resetPasswordForEmail).toHaveBeenCalledWith(a.email, { redirectTo: expect.stringContaining('next=%2Freset-password') });
});
it('updates the password through Auth and clears password fields', async () => {
  mock.auth.updateUser.mockResolvedValue({ error: null }); mountForm('reset');
  await userEvent.type(screen.getByLabelText('New password'), 'Long-enough-123');
  await userEvent.type(screen.getByLabelText('Confirm password'), 'Long-enough-123');
  await userEvent.click(screen.getByRole('button', { name: 'Save new password' }));
  await screen.findByText(/Your password has been updated/);
  expect(screen.getByLabelText('New password')).toHaveValue('');
});
it.each(['https://evil.example', '//evil.example', '/\\evil.example', '/auth/callback'])('blocks external and authentication-loop return paths: %s', (url) => {
  expect(safeNext(url)).toBe('/dashboard');
});


it('coalesces duplicate sign-in events and private requests until exact-token validation completes', async () => {
  const lookup = deferred(); mock.auth.getUser.mockReturnValueOnce(lookup.promise);
  mountProvider(); await waitFor(() => expect(mock.auth.getUser).toHaveBeenCalledTimes(1));
  const provide = setAccessTokenProvider.mock.calls.at(-1)[0];
  let completed = false; const pending = provide().then((token) => { completed = true; return token; });
  await act(async () => { mock.listener('SIGNED_IN', session(a)); mock.listener('TOKEN_REFRESHED', session(a)); });
  expect(completed).toBe(false); expect(mock.auth.getUser).toHaveBeenCalledTimes(1);
  expect(mock.auth.getUser).toHaveBeenCalledWith('test-account-a');
  await act(async () => lookup.resolve({ data: { user: a } }));
  expect(await pending).toBe('test-account-a'); await screen.findByText('account-a');
});

it('ignores an old-token unauthorized response after a validated token refresh', async () => {
  mountProvider(); await screen.findByText('account-a');
  await act(async () => mock.listener('TOKEN_REFRESHED', { ...session(a), access_token: 'refreshed-token' }));
  await waitFor(() => expect(mock.auth.getUser).toHaveBeenCalledWith('refreshed-token'));
  await act(async () => window.dispatchEvent(new CustomEvent('deptrust:unauthorized', { detail: { token: 'test-account-a' } })));
  expect(screen.getByText('account-a')).toBeInTheDocument(); expect(mock.auth.signOut).not.toHaveBeenCalled();
  await act(async () => window.dispatchEvent(new CustomEvent('deptrust:unauthorized', { detail: { token: 'refreshed-token' } })));
  await screen.findByText('signed out');
});
