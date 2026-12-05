import { exchangeAuthCode, getSupabaseClient } from '@/auth/supabase';

const mock = vi.hoisted(() => ({ exchange: vi.fn(), create: vi.fn() }));
vi.mock('@supabase/supabase-js', () => ({ createClient: (...args) => mock.create(...args) }));

it('retains PKCE/session settings and coalesces one-use exchanges across StrictMode remounts', async () => {
  window.__DEPTRUST_PUBLIC_CONFIG__ = { url: 'https://kwkyzvpiuqieoyxiinxe.supabase.co', publishable_key: 'sb_publishable_unit_fixture' };
  mock.exchange.mockResolvedValue({ error: null });
  mock.create.mockReturnValue({ auth: { exchangeCodeForSession: mock.exchange } });
  getSupabaseClient();
  const first = exchangeAuthCode('one-use-fixture');
  const second = exchangeAuthCode('one-use-fixture');
  expect(first).toBe(second);
  await first;
  expect(mock.exchange).toHaveBeenCalledTimes(1);
  expect(mock.create).toHaveBeenCalledWith(expect.any(String), expect.any(String), { auth: {
    storageKey: 'deptrust.auth.v1', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: 'pkce',
  } });
  delete window.__DEPTRUST_PUBLIC_CONFIG__;
});
