import fs from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '@playwright/test';

const fixture = new URL('../../backend/.phase4-test-accounts.json', import.meta.url);
test.skip(process.env.DEPTRUST_LIVE_BROWSER !== '1' || !fs.existsSync(fixture), 'Live accounts required.');
for (const theme of ['light', 'dark']) test(`${theme}: automated accessibility and keyboard checks`, async ({ page }) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 390, height: 900 });
  await page.addInitScript((mode) => localStorage.setItem('deptrust.ui.preferences', JSON.stringify({ theme: mode, reducedMotion: 'always' })), theme);
  const results = [];
  async function audit(path) {
    await page.goto(path); await page.locator('main').waitFor();
    await page.waitForTimeout(900);
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    results.push({ path, violations: result.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })) })) });
  }
  for (const path of ['/', '/auth/login', '/auth/register', '/auth/forgot-password', '/help', '/research']) await audit(path);
  await page.goto('/auth/login');
  const account = JSON.parse(fs.readFileSync(fixture, 'utf8')).accounts[0];
  await page.getByLabel('Email address').fill(account.email);
  await page.getByLabel('Password', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click(); await page.waitForURL('**/dashboard');
  for (const path of ['/dashboard', '/scanner', '/history', '/account', '/settings']) await audit(path);
  await page.getByRole('button', { name: 'Open navigation menu' }).click();
  await expect(page.getByRole('dialog', { name: 'Workspace navigation' })).toBeVisible();
  await page.keyboard.press('Escape'); await expect(page.getByRole('dialog')).toHaveCount(0);
  fs.writeFileSync(`../docs/test-results/${process.env.DEPTRUST_SCREENSHOT_PREFIX || ""}phase4-1-accessibility-${theme}.json`, JSON.stringify(results, null, 2));
  expect(results.filter((r) => r.violations.length)).toEqual([]);
});

test('touch controls, reduced motion and graphics fallback retain usable content', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: 'http://localhost:5173', viewport: { width: 320, height: 850 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const page = await context.newPage(); await page.goto('/');
  await expect(page.getByRole('img', { name: 'Interactive dependency verification diagram' })).toBeVisible();
  const choice = page.getByRole('button', { name: 'requests==2.19.1', exact: true });
  await choice.tap(); await expect(choice).toHaveAttribute('aria-pressed', 'true');
  await choice.focus(); await page.keyboard.press('Space');
  expect(await page.locator('canvas').count()).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await context.close();
  const fallback = await browser.newContext({ baseURL: 'http://localhost:5173', reducedMotion: 'no-preference' });
  await fallback.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2 }));
  const lowPower = await fallback.newPage(); await lowPower.goto('/');
  await expect(lowPower.getByRole('img', { name: 'Interactive dependency verification diagram' })).toBeVisible();
  expect(await lowPower.locator('canvas').count()).toBe(0);
  await fallback.close();
});
