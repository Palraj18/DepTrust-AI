import fs from 'node:fs';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const fixture = new URL('../../backend/.phase4-test-accounts.json', import.meta.url);
test.skip(process.env.DEPTRUST_PHASE9_BROWSER !== '1' || !fs.existsSync(fixture), 'Reserved live accounts and explicit research verification required.');

test('Phase 9 research, full calibrated SHAP, responsive controls and stable authenticated inference', async ({ page }) => {
  test.setTimeout(120000);
  const errors = []; page.on('pageerror', (error) => errors.push(error.message));
  const account = JSON.parse(fs.readFileSync(fixture, 'utf8')).accounts[0];
  await page.goto('/auth/login');
  await page.getByLabel('Email address').fill(account.email);
  await page.getByLabel('Password', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/research');
  const study = page.locator('#phase9-research');
  await expect(study).toContainText('3,330 package versions');
  await expect(study).toContainText('Research model remains separate from scans');
  await study.getByRole('button', { name: 'View research SHAP explanation' }).click();
  await study.getByLabel('Visible SHAP factors').selectOption('46');
  await expect(study.getByLabel('SHAP waterfall contributions').getByRole('button')).toHaveCount(46);
  await study.getByLabel('SHAP waterfall contributions').getByRole('button').first().click();
  await expect(study).toContainText('calibrated dataset report-membership output');
  await study.getByText('Controlled model comparison and dataset limits', { exact: true }).click();
  await expect(study.getByRole('table')).toContainText('Hybrid LR');
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await study.screenshot({ path: `../docs/test-results/phase9-research-${width}.png` });
  }
  const axe = await new AxeBuilder({ page }).include('#phase9-research').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  const actual = await page.evaluate(async () => {
    const session = JSON.parse(localStorage.getItem('deptrust.auth.v1'));
    const response = await fetch('/api/v1/ml/explain', { method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ ecosystem: 'npm', name: 'react' }) });
    const value = await response.json();
    return { status: response.status, model: value.model_version, contributions: value.shap?.contributions.length, residual: value.shap?.additivity_error };
  });
  expect(actual.status).toBe(200); expect(actual.model).toBe('synthetic-naming-v1'); expect(actual.contributions).toBe(19); expect(actual.residual).toBeLessThan(1e-5);
  expect(errors).toEqual([]);
});
