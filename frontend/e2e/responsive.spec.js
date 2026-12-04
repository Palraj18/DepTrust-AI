import fs from 'node:fs';
import { test, expect } from '@playwright/test';

const fixture = new URL('../../backend/.phase4-test-accounts.json', import.meta.url);
test.skip(process.env.DEPTRUST_LIVE_BROWSER !== '1' || !fs.existsSync(fixture), 'Live accounts required.');
const widths = [320, 360, 375, 390, 414, 768, 1024, 1440, 1920];
async function navigate(page, path) {
  await page.evaluate((next) => { history.pushState({}, '', next); window.dispatchEvent(new PopStateEvent('popstate')); }, path);
  await expect(page.locator('main')).toBeVisible();
  await page.waitForTimeout(180);
}
async function inspect(page, failures, path) {
  const overflow = await page.evaluate(() => {
    if (document.documentElement.scrollWidth <= innerWidth + 1) return null;
    return [...document.querySelectorAll('body *')].filter((el) => {
      const box = el.getBoundingClientRect(); return box.width > 0 && (box.right > innerWidth + 2 || box.left < -2 || (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX === 'visible'));
    }).slice(-8).map((el) => ({ tag: el.tagName, classes: el.className?.baseVal ?? el.className, text: el.textContent.slice(0, 65), width: el.scrollWidth, client: el.clientWidth }));
  });
  if (overflow) failures.push({ path, overflow });
}
for (const width of widths) for (const theme of ['light', 'dark']) {
  test(`${width}px ${theme}: complete page and interaction audit`, async ({ page }) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript((mode) => localStorage.setItem('deptrust.ui.preferences', JSON.stringify({ theme: mode, reducedMotion: 'always' })), theme);
    const failures = [], errors = [];
    page.on('pageerror', (err) => errors.push(err.name));
    await page.goto('/');
    for (const path of ['/', '/auth/login', '/auth/register', '/auth/forgot-password', '/reset-password', '/auth/callback', '/help', '/research']) {
      await navigate(page, path); await inspect(page, failures, path);
    }
    const account = JSON.parse(fs.readFileSync(fixture, 'utf8')).accounts[0];
    await navigate(page, '/auth/login');
    await page.getByLabel('Email address').fill(account.email);
    await page.getByLabel('Password', { exact: true }).fill(account.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
    for (const path of ['/dashboard', '/scanner?mode=manual', '/scanner?mode=package.json', '/scanner?mode=requirements.txt', '/scanner?mode=upload', '/history', '/account', '/settings', '/help', '/research', '/reports']) {
      await navigate(page, path); await inspect(page, failures, path);
    }
    await page.getByLabel('My account menu', { exact: true }).click();
    const menu = page.getByRole('menu'); await expect(menu).toBeVisible();
    await menu.locator('[data-radix-collection-item]').first().waitFor();
    // Stress presentation only; the authenticated account is unchanged.
    await menu.locator('div').first().evaluate((el) => { el.textContent = 'a-very-long-student-account-address-for-responsive-audit@example.test'; });
    const bounds = await menu.boundingBox();
    if (bounds.x < 0 || bounds.x + bounds.width > width + 1) failures.push({ path: 'account-menu', bounds });
    if ([320, 768, 1440].includes(width)) await page.screenshot({ path: `../docs/test-results/${process.env.DEPTRUST_SCREENSHOT_PREFIX || ""}phase4-1-menu-after-${width}-${theme}.png`, fullPage: true });
    await page.keyboard.press('Escape');
    await expect(menu).not.toBeVisible();
    await expect(page.getByLabel('My account menu', { exact: true })).toBeFocused();
    await page.goto('/history');
    await page.getByRole('link', { name: 'Open report', exact: true }).first().click();
    await expect(page.getByText('Saved report · original evidence')).toBeVisible();
    await inspect(page, failures, 'populated-results');
    await page.getByRole('button', { name: 'View Details', exact: true }).first().click();
    const dialog = page.getByRole('dialog'); await expect(dialog).toBeVisible();
    await inspect(page, failures, 'package-drawer');
    await page.keyboard.press('Escape'); await expect(dialog).not.toBeVisible();
    for (const path of ['/explainability', '/vulnerabilities', '/reports']) {
      await navigate(page, path); await inspect(page, failures, path);
    }
    if (width < 1024) {
      await page.getByRole('button', { name: 'Open navigation menu' }).click();
      await expect(page.getByRole('button', { name: 'Close navigation menu' })).toBeVisible();
      await page.getByRole('button', { name: 'Close navigation menu' }).click();
    }
    expect(errors).toEqual([]);
    expect(failures).toEqual([]);
  });
}
