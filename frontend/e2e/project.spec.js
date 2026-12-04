import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const fixture = new URL('../../backend/.phase4-test-accounts.json', import.meta.url);
test.skip(process.env.DEPTRUST_LIVE_BROWSER !== '1' || !fs.existsSync(fixture), 'Opt-in isolated accounts required.');
test.beforeEach(async ({ page }) => { page.setDefaultTimeout(10000); });
async function login(page) {
  const account = JSON.parse(fs.readFileSync(fixture, 'utf8')).accounts[0];
  await page.goto('/auth/login'); await page.getByLabel('Email address').fill(account.email); await page.getByLabel('Password', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click(); await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
}
async function submit(page) {
  const request = page.waitForResponse((r) => r.url().includes('/api/v1/project/') && r.request().method() === 'POST', { timeout: 150000 });
  await page.getByRole('button', { name: 'Scan project', exact: true }).click();
  const response = await request; expect(response.status()).toBe(200);
  await expect(page).toHaveURL(/\/results\/[a-f0-9-]+$/); await expect(page.getByText('Project dependency intelligence', { exact: true })).toBeVisible();
  return response.json();
}

for (const width of [390, 768, 1440]) for (const theme of ['light', 'dark']) {
  test(`project source graph, filters, lazy SHAP and coverage ${width}px ${theme}`, async ({ page }) => {
    test.setTimeout(150000); await page.setViewportSize({ width, height: 1000 });
    await page.addInitScript((theme) => localStorage.setItem('deptrust.ui.preferences', JSON.stringify({ theme, reducedMotion: 'always' })), theme);
    const errors = []; const unauthorized = [];
    page.on('pageerror', (e) => errors.push(e.message));page.on('response', (r) => { if (r.url().includes('/api/v1/') && r.status() === 401) unauthorized.push(r.url()); });
    await login(page); await page.goto('/scanner'); await page.getByRole('button', { name: 'Load source example' }).click();
    if (width === 1440 && theme === 'light') await page.screenshot({ path: `../docs/test-results/${process.env.DEPTRUST_SCREENSHOT_PREFIX || ''}phase7-scanner.png`, fullPage: true });
    const report = await submit(page); expect(report.results.length).toBe(2); expect(report.project.coverage.source_retained).toBe(false);
    await expect(page.getByLabel('Search graph')).toBeVisible(); await page.getByLabel('Search graph').fill('requests');
    await expect(page.getByRole('button', { name: 'Inspect requests', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Inspect requests', exact: true }).click(); await expect(page.getByRole('dialog')).toBeVisible(); await page.getByLabel('Close panel').click();
    await page.getByRole('button', { name: 'Collapse selected branch' }).click(); await page.getByRole('button', { name: 'Expand selected branch' }).click();
    await page.getByLabel('Search graph').fill(''); await page.getByLabel('Graph filter').selectOption('direct');
    await page.getByLabel('Ecosystem').selectOption('PyPI');
    await page.getByRole('tab', { name: 'ML & Explainability', exact: true }).click();
    await page.getByRole('button', { name: 'Explain selected package' }).click();
    await expect(page.getByText('synthetic-naming-v1', { exact: false }).first()).toBeVisible();
    await page.getByText('Why did the naming model produce this output?', { exact: true }).click();
    await expect(page.locator('[aria-label="SHAP waterfall contributions"]')).toBeVisible();
    if (width === 1440) await page.locator('[aria-label="SHAP waterfall contributions"]').screenshot({ path: `../docs/test-results/${process.env.DEPTRUST_SCREENSHOT_PREFIX || ''}phase7-shap-${theme}.png` });
    await page.getByRole('tab', { name: 'Scan Coverage', exact: true }).click();
    await expect(page.getByRole('table').filter({ has: page.getByText('Source-specific import evidence', { exact: false }) })).toBeVisible();
    await page.getByRole('tab', { name: 'Dependency Graph', exact: true }).click();
    await page.getByLabel('Search graph').scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.screenshot({ path: `../docs/test-results/${process.env.DEPTRUST_SCREENSHOT_PREFIX || ''}phase7-project-${width}-${theme}.png` });
    await page.locator('[aria-label="Interactive dependency graph"]').screenshot({ path: `../docs/test-results/${process.env.DEPTRUST_SCREENSHOT_PREFIX || ''}phase7-graph-${width}-${theme}.png` });
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) }))).toEqual([]);
    expect(errors).toEqual([]);expect(unauthorized).toEqual([]);
  });
}

test('manifest, lockfile, multiple uploads, ZIP, SBOM and private history comparison', async ({ page }) => {
  test.setTimeout(180000); await login(page);
  const ids = [];
  for (const [mode, path, content] of [['manifest', 'pyproject.toml', '[project]\nname="example"\nversion="1.0.0"\ndependencies=["requests==2.32.3"]\n'], ['lockfile', 'package-lock.json', JSON.stringify({ lockfileVersion: 3, packages: { '': { dependencies: { lodash: '4.17.20' } }, 'node_modules/lodash': { version: '4.17.20' } } })]]) {
    await page.goto('/scanner');await page.getByLabel('Advanced scan mode').selectOption(mode); await page.getByLabel('File path', { exact: true }).fill(path); await page.getByLabel('Manifest or lockfile content').fill(content);
    const report = await submit(page);ids.push(report.scan_id);
  }
  await page.goto('/scanner');await page.getByLabel('Advanced scan mode').selectOption('files');
  await page.getByLabel('Source, manifest or lockfiles').setInputFiles([{ name: 'app.tsx', mimeType: 'text/plain', buffer: Buffer.from('import type { ZodType } from "zod";') }, { name: 'index.cjs', mimeType: 'text/plain', buffer: Buffer.from('const x = require("react/jsx-runtime");') }]);
  expect((await submit(page)).project.coverage.files_analyzed).toBe(2);
  await page.goto('/scanner');await page.getByLabel('Advanced scan mode').selectOption('zip');
  await page.getByLabel('Project ZIP file').setInputFiles(fileURLToPath(new URL('../../research/phase7/browser-project.zip', import.meta.url)));
  const zipped = await submit(page);expect(zipped.source_type).toBe('project_zip');
  const download=page.waitForEvent('download');await page.getByRole('button', { name: 'Download CycloneDX SBOM' }).click();expect((await download).suggestedFilename()).toMatch(/\.cdx\.json$/);
  await page.goto('/history');
  for (const id of ids) await page.getByLabel(`Compare scan ${id.slice(0, 8)}`).check();
  await page.getByRole('button', { name: 'Compare selected scans (2/2)' }).click();await expect(page.getByRole('region', { name: 'Scan comparison results' })).toBeVisible();
  await page.screenshot({ path: `../docs/test-results/${process.env.DEPTRUST_SCREENSHOT_PREFIX || ''}phase7-comparison.png`, fullPage: true });
  await page.getByLabel('Scan source').selectOption('project_zip');await expect(page.locator('article').first()).toBeVisible();expect(await page.locator('article').count()).toBeGreaterThan(0);
});

test('public GitHub URL form returns a stored commit-pinned snapshot', async ({ page }) => {
  test.setTimeout(180000); await login(page);await page.goto('/scanner');await page.getByLabel('Advanced scan mode').selectOption('github');
  await page.getByLabel('Public GitHub repository URL').fill('https://github.com/pypa/sampleproject');
  const report=await submit(page);expect(report.project.repository.commit).toMatch(/^[a-f0-9]{40}$/);expect(report.persistence.status).toBe('saved');
  await page.getByRole('tab', { name: 'Scan Coverage', exact: true }).click();await page.screenshot({ path: `../docs/test-results/${process.env.DEPTRUST_SCREENSHOT_PREFIX || ''}phase7-github.png`, fullPage: true });
});
