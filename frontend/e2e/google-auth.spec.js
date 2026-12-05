import fs from 'node:fs';
import { test, expect } from '@playwright/test';

test.skip(process.env.DEPTRUST_GOOGLE_BROWSER !== '1', 'Explicit local Google handoff verification only; never enters Google credentials.');

test('Google controls, email fallback and cancellation fit desktop/mobile themes', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.name));
  for (const [width, theme, route] of [[1440, 'dark', 'login'], [390, 'dark', 'login'], [1440, 'light', 'register'], [390, 'light', 'register']]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/auth/' + route);
    await page.evaluate(t => localStorage.setItem('deptrust.ui.preferences', JSON.stringify({ theme: t })), theme);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeEnabled();
    await expect(page.getByLabel('Email address')).toBeVisible();
    await expect(page.getByText('or continue with email')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `../docs/test-results/phase12-1-${route}-${width}-${theme}.png`, fullPage: true });
  }
  await page.goto('/auth/callback#error=access_denied&error_description=UNTRUSTED_PROVIDER_DETAIL');
  await expect(page.getByText(/Google sign-in was cancelled/)).toBeVisible();
  expect(new URL(page.url()).hash).toBe('');
  await expect(page.getByText('UNTRUSTED_PROVIDER_DETAIL')).toHaveCount(0);
  await page.getByRole('link', { name: 'Return to sign in', exact: true }).click();
  await page.goto('/history');
  await expect(page).toHaveURL(/\/auth\/login\?next=/);
  expect(errors).toEqual([]);
});

test('real Supabase authorization redirects to Google; stop before account interaction', async ({ page }) => {
  const observations = {};
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.hostname === 'kwkyzvpiuqieoyxiinxe.supabase.co' && url.pathname === '/auth/v1/authorize') {
      observations.provider = url.searchParams.get('provider');
      observations.callback = url.searchParams.get('redirect_to');
      observations.pkce = Boolean(url.searchParams.get('code_challenge'));
      observations.pkceMethod = url.searchParams.get('code_challenge_method');
    }
  });
  await page.goto('/auth/login');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await page.waitForURL(url => url.hostname === 'accounts.google.com', { waitUntil: 'domcontentloaded', timeout: 45000 });
  const google = new URL(page.url());
  observations.googleHost = google.hostname;
  observations.accountSelectionRequested = google.searchParams.get('prompt') === 'select_account';
  observations.googleCallback = google.searchParams.get('redirect_uri');
  observations.scopes = (google.searchParams.get('scope') || '').split(' ').filter(Boolean).sort();
  observations.manualGoogleLogin = 'not performed';
  expect(observations.provider).toBe('google');
  expect(observations.callback).toBe('http://localhost:5173/auth/callback');
  expect(observations.pkce).toBe(true);
  expect(observations.pkceMethod.toLowerCase()).toBe('s256');
  expect(observations.googleCallback).toBe('https://kwkyzvpiuqieoyxiinxe.supabase.co/auth/v1/callback');
  expect(observations.accountSelectionRequested).toBe(true);
  expect(observations.scopes.every(scope => ['openid', 'email', 'profile', 'https://www.googleapis.com/auth/userinfo.email', 'https://www.googleapis.com/auth/userinfo.profile'].includes(scope))).toBe(true);
  // Never serialize the complete Google URL: it contains ephemeral OAuth state.
  fs.writeFileSync('../docs/test-results/phase12-1-google-handoff.json', JSON.stringify(observations, null, 2));
});
