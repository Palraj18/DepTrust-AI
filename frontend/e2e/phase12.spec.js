import fs from 'node:fs';
import { test, expect } from '@playwright/test';

const fixturePath = new URL('../../backend/.phase4-test-accounts.json', import.meta.url);
const evidencePath = new URL('../../docs/test-results/phase12-live.json', import.meta.url);
test.skip(process.env.DEPTRUST_PHASE12_BROWSER !== '1' || !fs.existsSync(fixturePath), 'Opt-in local verification with disposable accounts only.');

async function login(page) {
  const account = JSON.parse(fs.readFileSync(fixturePath, 'utf8')).accounts[0];
  await page.goto('/auth/login');
  await page.getByLabel('Email address').fill(account.email);
  await page.getByLabel('Password', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

test('served demo actions populate inputs without submitting, session restores and mobile themes fit', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/history');
  await expect(page).toHaveURL(/\/auth\/login/);
  await login(page);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  await page.goto('/scanner');
  let submissions = 0;
  page.on('request', r => { if (r.method() === 'POST' && /\/(scans|project|jobs)\//.test(r.url())) submissions++; });
  await page.getByRole('button', { name: 'Load Demo Example', exact: true }).first().click();
  await expect(page.locator('#pkg-name-0')).toHaveValue('lodash');
  for (const tab of ['Paste package.json', 'Paste requirements.txt', 'Upload a File']) {
    await page.getByRole('tab', { name: tab, exact: true }).click();
    await page.getByRole('button', { name: /Load Demo/ }).first().click();
    await expect(page.getByRole('button', { name: /^(Scan package.json|Scan requirements.txt|Upload & Scan File)$/ })).toBeEnabled();
  }
  for (const language of ['python', 'javascript', 'typescript']) {
    await page.locator('#adv-language').selectOption(language);
    await page.locator('#adv-content').fill('');
    await page.getByRole('button', { name: 'Load source example', exact: true }).click();
    await expect(page.locator('#adv-content')).not.toHaveValue('');
    await expect(page.locator('#adv-file-path')).toHaveValue(language === 'python' ? 'app.py' : language === 'javascript' ? 'app.js' : 'app.ts');
  }
  for (const [mode, formats] of [['manifest', ['pyproject.toml', 'Pipfile']], ['lockfile', ['package-lock.json', 'pnpm-lock.yaml', 'Pipfile.lock']]]) {
    await page.locator('#adv-scan-mode').selectOption(mode);
    for (const format of formats) {
      await page.getByRole('button', { name: format, exact: true }).click();
      await page.locator('#adv-content').fill('');
      await page.getByRole('button', { name: `Load Demo ${format}`, exact: true }).click();
      await expect(page.locator('#adv-file-path')).toHaveValue(format);
      await expect(page.locator('#adv-content')).not.toHaveValue('');
    }
  }
  for (const [mode, action] of [['files', 'Load Multi-File Demo'], ['zip', 'Load Demo ZIP'], ['github', 'Load Demo Repository']]) {
    await page.locator('#adv-scan-mode').selectOption(mode);
    await page.getByRole('button', { name: action, exact: true }).click();
    if (mode === 'github') await expect(page.locator('#adv-github-url')).toHaveValue('https://github.com/pypa/sampleproject');
    else await expect(page.getByRole('button', { name: 'Scan project', exact: true })).toBeEnabled();
  }
  expect(submissions).toBe(0);
  for (const theme of ['dark', 'light']) {
    await page.evaluate(t => localStorage.setItem('deptrust.ui.preferences', JSON.stringify({ theme: t, density: 'comfortable', reducedMotion: 'always' })), theme);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of ['/dashboard', '/scanner', '/history', '/research', '/reports']) {
      await page.goto(path);
      await expect(page.locator('main')).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    }
    await page.screenshot({ path: `../docs/test-results/phase12-mobile-${theme}.png` });
  }
  expect(errors).toEqual([]);
});

test('genuine saved results, graph controls, export and completed SHAP Studio', async ({ page }) => {
  const proof = JSON.parse(fs.readFileSync(evidencePath, 'utf8')).checks;
  const multi = proof.find(x => x.check === 'multi_file' && x.status === 200);
  const shap = proof.find(x => x.check === 'celery_artifacts_explain');
  test.skip(!multi || !shap, 'Run the Phase 12 live verifier first.');
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await login(page);
  await page.goto(`/results/${multi.scan_id}`);
  await expect(page.getByText('Saved report · original evidence')).toBeVisible();
  await expect(page.getByText('Exact version unknown', { exact: true }).filter({ visible: true }).first()).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'JSON', exact: true }).first().click();
  expect((await download).suggestedFilename()).toMatch(/\.json$/);
  const graph = page.locator('[aria-label="Interactive dependency graph"]');
  await expect(graph).toBeVisible();
  await expect(graph.locator('.react-flow__node').first()).toBeVisible();
  await graph.locator('.react-flow__node').first().hover();
  await graph.locator('.react-flow__node').first().click();
  await expect(page.locator('[aria-label="Graph node details"]')).toBeVisible();
  const initialTransform = await graph.locator('.react-flow__viewport').getAttribute('style');
  await graph.locator('.react-flow__controls-zoomin').click();
  await expect(graph.locator('.react-flow__viewport')).not.toHaveAttribute('style', initialTransform);
  await page.getByLabel('Graph filter', { exact: true }).selectOption('transitive');
  await expect(graph.locator('.react-flow__node').filter({ hasText: 'is-number' }).first()).toBeVisible();
  await page.getByLabel('Graph filter', { exact: true }).selectOption('all');
  await page.getByLabel('Search graph', { exact: true }).fill('lodash');
  await page.getByLabel('Search graph', { exact: true }).fill('');
  await expect(page.getByRole('region', { name: 'Dependency graph table', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Recommendations & Conflicts', exact: true }).click();
  await page.goto(`/dashboard?job=${shap.id}`);
  await expect(page.getByRole('region', { name: 'Job details', exact: true })).toContainText(/completed/i);
  const article = page.locator('article').filter({ hasText: '#' + shap.id.slice(0, 8) });
  await article.getByRole('button', { name: 'Track progress', exact: true }).click();
  await article.getByRole('link', { name: 'Full Studio', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/jobs/${shap.id}/explanation$`));
  await expect(page.getByText('Dedicated SHAP Studio', { exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'SHAP explanation', exact: true })).toContainText('synthetic-positive probability');
  await page.getByRole('button', { name: /Nearest anchor edit distance/ }).hover();
  await expect(page.getByRole('tooltip')).toContainText('Levenshtein');
  await page.keyboard.press('Escape');
  await page.screenshot({ path: '../docs/test-results/phase12-shap-studio.png', fullPage: true });
  await page.getByLabel('My account menu', { exact: true }).click();
  await page.getByRole('menuitem', { name: 'Sign out', exact: true }).click();
  await page.goto('/history');
  await expect(page).toHaveURL(/\/auth\/login/);
  expect(errors).toEqual([]);
});

test('visible controls submit a genuine background scan and SHAP job', async ({ page }) => {
  test.setTimeout(180000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await login(page);
  await page.goto('/scanner');
  await page.locator('#pkg-name-0').fill('@types/is-number');
  await page.locator('#pkg-ver-0').fill('3.0.0');
  await page.getByRole('checkbox', { name: /Run this scan in the background/ }).check();
  const submission = page.waitForResponse(r => r.url().endsWith('/jobs/manual') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Scan Packages', exact: true }).click();
  const response = await submission;
  expect(response.status()).toBe(202);
  const job = await response.json();
  await expect(page).toHaveURL(new RegExp(`/dashboard\\?job=${job.id}$`));
  await expect(page.getByRole('region', { name: 'Job details', exact: true })).toContainText(/Status: (completed|Completed with partial results)/, { timeout: 90000 });
  await page.getByRole('region', { name: 'Job details', exact: true }).getByRole('link', { name: 'Open completed report', exact: true }).click();
  const queued = page.waitForResponse(r => r.url().endsWith('/jobs/artifacts/explain') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Queue SHAP explanation', exact: true }).click();
  const explanationResponse = await queued;
  expect(explanationResponse.status()).toBe(202);
  const explanation = await explanationResponse.json();
  const article = page.locator('article').filter({ hasText: '#' + explanation.id.slice(0, 8) });
  await expect(article.getByRole('link', { name: 'Full Studio', exact: true })).toBeVisible({ timeout: 60000 });
  await article.getByRole('link', { name: 'Full Studio', exact: true }).click();
  await expect(page.getByRole('region', { name: 'SHAP explanation', exact: true })).toContainText('19 feature contributions');
  expect(errors).toEqual([]);
});
