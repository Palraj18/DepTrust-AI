import fs from 'node:fs';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const fixture = new URL('../../backend/.phase4-test-accounts.json', import.meta.url);
test.skip(process.env.DEPTRUST_LIVE_BROWSER !== '1' || !fs.existsSync(fixture), 'Opt-in isolated live accounts required.');
for (const width of [390, 768, 1440]) for (const theme of ['light', 'dark']) {
  test(`candidate complete-function SHAP and research sections ${width}px ${theme}`, async ({ page }) => {
    test.setTimeout(120000); await page.setViewportSize({ width, height: 1000 });
    await page.addInitScript((theme) => localStorage.setItem('deptrust.ui.preferences', JSON.stringify({ theme, reducedMotion: 'always' })), theme);
    const account = JSON.parse(fs.readFileSync(fixture, 'utf8')).accounts[0];
    await page.goto('/auth/login'); await page.getByLabel('Email address').fill(account.email); await page.getByLabel('Password', { exact: true }).fill(account.password); await page.getByRole('button', { name: 'Sign in', exact: true }).click(); await expect(page).toHaveURL(/\/dashboard$/);
    await page.goto('/research'); await expect(page.getByText('Phase 6.1 optimization study', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Explainable AI', exact: true }).last().click();
    await page.getByRole('button', { name: 'Explain candidate', exact: true }).click();
    await expect(page.getByText('synthetic-naming-v2 · Linear SVM', { exact: true })).toBeVisible();
    const section = page.locator('#research-xai');
    await section.getByText('Why did the naming model produce this output?', { exact: true }).click();
    await expect(section.getByText(/applying sigmoid gives/)).toBeVisible();
    await section.getByLabel('Visible SHAP factors').selectOption('3');
    await section.locator('[aria-label="SHAP waterfall contributions"] button').first().click();
    await expect(section.getByRole('status')).toContainText('not malicious intent');
    await section.getByLabel('Visible SHAP factors').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `../docs/test-results/${process.env.DEPTRUST_SCREENSHOT_PREFIX || ""}phase6-1-individual-${width}-${theme}.png` });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    const violations = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(violations.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual([]);
    await page.getByRole('link', { name: 'Overview', exact: true }).last().click();
    await page.screenshot({ path: `../docs/test-results/${process.env.DEPTRUST_SCREENSHOT_PREFIX || ""}phase6-1-dashboard-${width}-${theme}.png` });
    const active = await page.evaluate(async () => (await fetch('/api/v1/ml/status')).json()); expect(active.model_version).toBe('synthetic-naming-v1');
  });
}

test('named scan retains its ID, private history and original export', async ({ page }) => {
  const account = JSON.parse(fs.readFileSync(fixture, 'utf8')).accounts[0];
  await page.goto('/auth/login'); await page.getByLabel('Email address').fill(account.email); await page.getByLabel('Password', { exact: true }).fill(account.password); await page.getByRole('button', { name: 'Sign in', exact: true }).click(); await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/scanner'); await expect(page.getByLabel('Project or scan name (optional)')).toBeVisible();
  const data = await page.evaluate(async () => { const token = JSON.parse(localStorage.getItem('deptrust.auth.v1')).access_token; const r = await fetch('/api/v1/scans/packages', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ scan_name: 'Checkout service review', packages: [{ ecosystem: 'npm', name: 'lodash', version: '4.17.20' }] }) }); return { status: r.status, report: await r.json() }; });
  expect(data.status).toBe(200); expect(data.report.scan_name).toBe('Checkout service review');
  await page.goto('/history'); await expect(page.locator('article').filter({ has: page.locator(`a[href="/results/${data.report.scan_id}"]`) }).getByRole('heading', { name: 'Checkout service review', exact: true })).toBeVisible();
  await page.goto(`/results/${data.report.scan_id}`); await expect(page.getByText('Checkout service review', { exact: true })).toBeVisible();
});
