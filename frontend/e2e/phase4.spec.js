import fs from 'node:fs';
import { randomBytes } from 'node:crypto';
import { test, expect } from '@playwright/test';

// Temporary reserved-domain fixtures, created by the opt-in live backend script.
// No auth payload, token, password or browser storage is recorded in artifacts.
const fixturePath = new URL('../../backend/.phase4-test-accounts.json', import.meta.url);
const enabled = process.env.DEPTRUST_LIVE_BROWSER === '1' && fs.existsSync(fixturePath);
test.skip(!enabled, 'Opt-in live Supabase accounts and running local servers required.');
async function login(page, index = 0) {
  const account = JSON.parse(fs.readFileSync(fixturePath, 'utf8')).accounts[index];
  await page.goto('/auth/login');
  await page.getByLabel('Email address').fill(account.email);
  await page.getByLabel('Password', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
}
async function noOverflow(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
}

test('real browser login, restore, saved history, original evidence, exports, scan, delete and logout', async ({ page }) => {
  const errors = []; page.on('pageerror', (error) => errors.push(error.name));
  await page.goto('/history');
  await expect(page).toHaveURL(/\/auth\/login\?next=/);
  await login(page);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  await page.goto('/history');
  await expect(page.getByRole('heading', { name: 'Scan History' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Open report/ }).first()).toBeVisible();
  await page.getByLabel('Search package names').fill('lodash');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByRole('link', { name: /Open report/ }).first().click();
  await expect(page.getByText('Saved report · original evidence')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'JSON', exact: true }).first().click();
  expect((await download).suggestedFilename()).toMatch(/\.json$/);
  await page.goto('/scanner');
  await page.locator('#pkg-name-0').fill('@types/is-number');
  await page.locator('#pkg-ver-0').fill('3.0.0');
  await page.getByRole('button', { name: 'Scan Packages', exact: true }).click();
  await expect(page).toHaveURL(/\/results\/[a-f0-9-]+$/, { timeout: 75000 });
  const scanId = page.url().split('/').pop();
  await page.reload();
  await expect(page.getByText('Saved report · original evidence')).toBeVisible();
  await page.goto('/history');
  // The action is labelled with its report identifier for accessible, unambiguous selection.
  await page.getByRole('button', { name: `Delete scan ${scanId.slice(0, 8)}` }).click();
  await page.getByRole('button', { name: 'Delete scan', exact: true }).click();
  await expect(page.getByText('Scan deleted', { exact: true })).toBeVisible();
  await expect(page.locator(`a[href="/results/${scanId}"]`)).toHaveCount(0);
  await page.goto('/account');
  await page.getByLabel('Display name').fill('Browser verified profile');
  await page.getByRole('button', { name: 'Save profile & preferences' }).click();
  await expect(page.getByText('Your profile and current display preferences have been saved.')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Display name')).toHaveValue('Browser verified profile');
  await page.getByLabel('My account menu', { exact: true }).click();
  await page.getByRole('menuitem', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/auth\/login/);
  await page.goto('/history');
  await expect(page).toHaveURL(/\/auth\/login/);
  expect(await page.evaluate(() => localStorage.getItem('deptrust.auth.v1'))).toBeNull();
  expect(errors).toEqual([]);
});

for (const width of [390, 768, 1440]) {
  test(`authenticated pages fit ${width}px viewport`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await login(page, 1);
    for (const path of ['/dashboard', '/scanner', '/history', '/account', '/settings']) {
      await page.goto(path); await expect(page.locator('main')).toBeVisible();
      await page.waitForTimeout(250); await noOverflow(page);
    }
    await page.screenshot({ path: `../docs/test-results/${process.env.DEPTRUST_SCREENSHOT_PREFIX || ""}phase4-settings-${width}.png`, fullPage: true });
  });
}

test('changes a real account password, signs in with it and restores the fixture password', async ({ page }) => {
  const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
  const original = fixture.accounts[0].password;
  const replacement = randomBytes(24).toString('base64url') + '!Aa9';
  await login(page);
  async function change(current, next) {
    await page.goto('/account');
    await page.getByLabel('Current password').fill(current);
    await page.getByLabel('New password', { exact: true }).fill(next);
    await page.getByLabel('Confirm new password').fill(next);
    await page.getByRole('button', { name: 'Change password', exact: true }).click();
    await expect(page.getByText('Your password has been changed.')).toBeVisible();
    fixture.accounts[0].password = next;
    fs.writeFileSync(fixturePath, JSON.stringify(fixture));
  }
  await change(original, replacement);
  await page.getByLabel('My account menu', { exact: true }).click();
  await page.getByRole('menuitem', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/auth\/login/);
  await login(page);
  await change(replacement, original);
});
