import fs from 'node:fs';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const fixture = new URL('../../backend/.phase4-test-accounts.json', import.meta.url);
test.skip(process.env.DEPTRUST_LIVE_BROWSER !== '1' || !fs.existsSync(fixture), 'Opt-in isolated live accounts required.');
for (const width of [390, 768, 1440]) for (const theme of ['light', 'dark']) {
  test(`real stored ML, SHAP interaction and API ${width}px ${theme}`, async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript((mode) => localStorage.setItem('deptrust.ui.preferences', JSON.stringify({ theme: mode, reducedMotion: 'always' })), theme);
    const errors = []; page.on('pageerror', (e) => errors.push(e.name));
    const account = JSON.parse(fs.readFileSync(fixture, 'utf8')).accounts[0];
    await page.goto('/auth/login'); await page.getByLabel('Email address').fill(account.email); await page.getByLabel('Password', { exact: true }).fill(account.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click(); await expect(page).toHaveURL(/\/dashboard$/);
    const remote = await page.evaluate(async () => {
      const session = JSON.parse(localStorage.getItem('deptrust.auth.v1'));
      const response = await fetch('/api/v1/ml/explain', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ ecosystem: 'PyPI', name: 'requests' }) });
      return { status: response.status, data: await response.json() };
    });
    expect(remote.status).toBe(200); expect(remote.data.available).toBe(true); expect(remote.data.shap.additivity_error).toBeLessThan(.00001);
    await page.goto('/history'); await page.getByRole('link', { name: 'Open report', exact: true }).first().click();
    await expect(page.getByText('Saved report · original evidence')).toBeVisible();
    await page.getByRole('button', { name: 'View Details', exact: true }).first().click();
    await expect(page.getByRole('heading', { name: 'Experimental naming-pattern model' })).toBeVisible();
    await page.getByText('Why did the naming model produce this output?', { exact: true }).click();
    await expect(page.getByLabel('Visible SHAP factors')).toBeVisible();
    await page.getByLabel('Visible SHAP factors').selectOption('3');
    await page.locator('[aria-label="SHAP waterfall contributions"] button').first().click();
    await expect(page.getByRole('status').filter({ hasText: 'not malicious intent' })).toBeVisible();
    await page.getByLabel('Visible SHAP factors').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `../docs/test-results/${process.env.DEPTRUST_SCREENSHOT_PREFIX || ""}phase6-shap-${width}-${theme}.png`, fullPage: false });
    const violations = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(violations.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual([]);
    await page.keyboard.press('Escape');
    await page.goto('/research'); await expect(page.getByText('Random Forest (selected)', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.screenshot({ path: `../docs/test-results/${process.env.DEPTRUST_SCREENSHOT_PREFIX || ""}phase6-models-${width}-${theme}.png`, fullPage: true });
    expect(errors).toEqual([]);
  });
}
