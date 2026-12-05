import { StrictMode } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '@/context/contextStore';
import { AuthPage } from '@/pages/AuthPage';
import { AuthCallbackPage } from '@/pages/AuthCallbackPage';
import { safeNext } from '@/auth/supabase';

const mock = vi.hoisted(() => ({ oauth: vi.fn(), exchange: vi.fn(), password: vi.fn() }));
const client = { auth: { signInWithOAuth: mock.oauth, signInWithPassword: mock.password } };
vi.mock('@/auth/supabase', async (original) => ({ ...await original(),
  getSupabaseClient: () => client, exchangeAuthCode: (...args) => mock.exchange(...args),
}));
beforeEach(() => { vi.clearAllMocks(); window.history.replaceState({}, '', '/'); });
afterEach(cleanup);

function form(mode = 'login', configured = true) {
  render(<MemoryRouter initialEntries={['/auth/login?next=%2Fhistory']}><AuthContext.Provider value={{ client, configured, loading: false, user: null }}><AuthPage mode={mode} /></AuthContext.Provider></MemoryRouter>);
}

it.each(['login', 'register'])('starts Google PKCE login/registration from %s with only identity scopes and an internal return', async mode => {
  mock.oauth.mockResolvedValue({ error: null }); form(mode);
  fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
  await waitFor(() => expect(mock.oauth).toHaveBeenCalledTimes(1));
  expect(mock.oauth).toHaveBeenCalledWith({ provider: 'google', options: {
    redirectTo: `${window.location.origin}/auth/callback`, scopes: 'openid email profile', queryParams: { prompt: 'select_account' },
  } });
  expect(screen.getByText('or continue with email')).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent('Opening Google sign-in');
  expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeDisabled();
});

it('prevents duplicate Google requests and concurrent email submission, then restores after browser Back', async () => {
  mock.oauth.mockResolvedValue({ error: null }); form();
  const button = screen.getByRole('button', { name: 'Continue with Google' });
  fireEvent.click(button); fireEvent.click(button);
  expect(mock.oauth).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button', { name: 'Sign in', exact: true })).toBeDisabled();
  await act(async () => window.dispatchEvent(new Event('pageshow')));
  expect(button).toBeEnabled();
});

it.each([false, true])('recovers from SDK errors without echoing provider details (throws=%s)', async throws => {
  const secretLike = new Error('DO-NOT-DISPLAY-provider-details');
  if (throws) mock.oauth.mockRejectedValue(secretLike); else mock.oauth.mockResolvedValue({ error: secretLike });
  form(); fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
  await screen.findByText(/Google sign-in could not be started/);
  expect(screen.queryByText(/DO-NOT-DISPLAY/)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeEnabled();
});

it('disables Google when configuration is unavailable', () => {
  form('login', false);
  expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeDisabled();
});
it('retains email/password login without invoking Google', async () => {
  mock.password.mockResolvedValue({ error: null }); form();
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'email@example.test' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'fixture-password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in', exact: true }));
  await screen.findByText(/Verifying your session/);
  expect(mock.password).toHaveBeenCalledWith({ email: 'email@example.test', password: 'fixture-password' });
  expect(mock.oauth).not.toHaveBeenCalled();
});
it.each(['forgot', 'reset'])('keeps Google out of the %s password flow', mode => {
  form(mode); expect(screen.queryByRole('button', { name: 'Continue with Google' })).not.toBeInTheDocument();
});

function callback(url) {
  window.history.replaceState({}, '', url);
  render(<StrictMode><MemoryRouter initialEntries={['/auth/callback']}><Routes>
    <Route path="/auth/callback" element={<AuthCallbackPage />} />
    <Route path="/dashboard" element={<p>Dashboard destination</p>} />
    <Route path="/history" element={<p>History destination</p>} />
    <Route path="/reset-password" element={<p>Password recovery destination</p>} />
  </Routes></MemoryRouter></StrictMode>);
}
it.each(['?error=access_denied&error_description=DO-NOT-DISPLAY', '#error=access_denied&error_description=DO-NOT-DISPLAY'])('handles cancelled OAuth and scrubs the callback URL: %s', suffix => {
  callback('/auth/callback' + suffix);
  return screen.findByText(/Google sign-in was cancelled/).then(() => {
    expect(mock.exchange).not.toHaveBeenCalled();
    expect(window.location.search + window.location.hash).toBe('');
    expect(screen.queryByText(/DO-NOT-DISPLAY/)).not.toBeInTheDocument();
  });
});
it.each([['/history', 'History destination'], ['https://evil.example', 'Dashboard destination'], ['/reset-password', 'Password recovery destination']])('exchanges a code and safely routes to %s', async (next, destination) => {
  mock.exchange.mockResolvedValue({ error: null });
  callback('/auth/callback?code=one-use-code&next=' + encodeURIComponent(next));
  await screen.findByText(destination);
  expect(mock.exchange).toHaveBeenCalledWith('one-use-code');
  expect(window.location.search).toBe('');
});
it('reports expired/mismatched PKCE without showing SDK details', async () => {
  mock.exchange.mockResolvedValue({ error: new Error('DO-NOT-DISPLAY') });
  callback('/auth/callback?code=expired');
  await screen.findByText(/invalid or expired/);
  expect(screen.queryByText(/DO-NOT-DISPLAY/)).not.toBeInTheDocument();
});
it.each(['//evil.example', '/\t/evil.example', '/safe/../auth/callback', '/%2f%2fevil.example', '/%5cevil.example'])('rejects unsafe/normalized redirect %s', target => {
  expect(safeNext(target)).toBe('/dashboard');
});
