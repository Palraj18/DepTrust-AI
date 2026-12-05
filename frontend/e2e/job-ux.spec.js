import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const root = path.resolve(import.meta.dirname, '../..');
const fixturePath = path.join(root, 'backend/.phase4-test-accounts.json');
test.skip(process.env.DEPTRUST_JOB_UX_BROWSER !== '1' || !fs.existsSync(fixturePath), 'Explicit reserved-account live verification only.');
const evidence = path.join(root, 'research/phase8_1_job_ux');
function docker(args, input) { return execFileSync('docker', ['compose', '--env-file', 'infra/.env', ...args], { cwd: root, input, encoding: 'utf8', timeout: 60000, stdio: ['pipe', 'pipe', 'pipe'] }); }
async function login(page, index = 0) {
  const account = JSON.parse(fs.readFileSync(fixturePath, 'utf8')).accounts[index];
  await page.goto('/auth/login');
  await page.getByLabel('Email address').fill(account.email);
  await page.getByLabel('Password', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}
async function api(page, endpoint, data) {
  return page.evaluate(async ({ endpoint, data }) => {
    const session = JSON.parse(localStorage.getItem('deptrust.auth.v1'));
    const response = await fetch('/api/v1/' + endpoint, { method: data ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + session.access_token, ...(data && { 'Content-Type': 'application/json' }) }, ...(data && { body: JSON.stringify(data) }) });
    return { status: response.status, data: await response.json() };
  }, { endpoint, data });
}
const panel = (page) => page.getByRole('region', { name: 'Job details', exact: true });
async function noOverflow(page) { await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true); }

test('real durable state details, focus, filtering, cancellation and retry', async ({ page }) => {
  test.setTimeout(180000);
  await login(page);
  const privateFixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
  const publicFixture = { project_ref: privateFixture.project_ref, accounts: privateFixture.accounts.map(({ id, email }) => ({ id, email })) };
  let jobs;
  docker(['stop', 'worker']);
  try {
    jobs = JSON.parse(docker(['exec', '-T', 'backend', 'python', '-m', 'backend.scripts.phase8_1_job_ux_live', 'states'], JSON.stringify(publicFixture)));
    await page.goto(`/dashboard?job=${jobs.running}`);
    await expect(panel(page)).toContainText('Status: running');
    await expect(panel(page)).toContainText('Execution attempts');
    await expect(panel(page)).toBeFocused();
    await panel(page).getByRole('button', { name: 'Close job details' }).click();
    await expect(panel(page)).toHaveCount(0);
    await page.locator('article').filter({ hasText: '#' + jobs.running.slice(0, 8) }).getByRole('button', { name: 'Track progress' }).click();
    await expect(panel(page)).toBeFocused();
    await page.screenshot({ path: '../docs/test-results/job-ux-running.png', fullPage: true });
  } finally {
    docker(['exec', '-T', 'backend', 'python', '-m', 'backend.scripts.phase8_1_job_ux_live', 'release']);
    docker(['up', '--no-build', '-d', 'worker']);
  }
  fs.writeFileSync(path.join(evidence, 'controlled-state-fixtures.json'), JSON.stringify({ ...jobs, note: 'Reserved-account controlled durable states; not experimental computation timings.' }, null, 2));
  await page.setViewportSize({ width: 320, height: 900 });
  for (const state of ['queued', 'failed', 'cancelled']) {
    await page.goto(`/dashboard?job=${jobs[state]}`);
    await expect(panel(page)).toContainText(`Status: ${state}`);
    await page.getByLabel('Search background jobs').fill('no-match-for-fixtures');
    await expect(panel(page)).toBeVisible();
    await noOverflow(page);
    await page.screenshot({ path: `../docs/test-results/job-ux-${state}-320.png`, fullPage: true });
  }
  await page.goto(`/dashboard?job=${jobs.queued}`);
  await panel(page).getByRole('button', { name: 'Request cancellation', exact: true }).click();
  await expect(panel(page)).toContainText('Status: cancelled');
  await page.goto(`/dashboard?job=${jobs.failed}`);
  const response = page.waitForResponse((r) => r.url().endsWith(`/jobs/${jobs.failed}/retry`) && r.request().method() === 'POST');
  await panel(page).getByRole('button', { name: 'Retry job', exact: true }).click();
  const retried = await response; expect(retried.status()).toBe(202);
  const replacement = await retried.json();
  await expect(page).toHaveURL(new RegExp(`job=${replacement.id}`));
  await expect(panel(page)).toContainText(/Status: (completed|Completed with partial results)/, { timeout: 100000 });
  await expect(panel(page).getByRole('link', { name: 'Open completed report' })).toBeVisible();
});

test('actual SHAP jobs: fresh and cache reuse, interactive private explanation, JSON and responsive controls', async ({ page, browser }) => {
  test.setTimeout(240000);
  const errors = []; page.on('pageerror', (error) => errors.push(error.message));
  await login(page); await page.goto('/scanner');
  await page.getByLabel(/Run this scan in the background/).check();
  await page.locator('#pkg-name-0').fill('is-odd');
  await page.locator('#pkg-ver-0').fill('3.0.1');
  const submission = page.waitForResponse((r) => r.url().endsWith('/jobs/manual') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Scan Packages', exact: true }).click();
  const response = await submission; expect(response.status()).toBe(202); const scan = await response.json();
  await expect(panel(page)).toContainText(/Status: (completed|Completed with partial results)/, { timeout: 100000 });
  await panel(page).getByRole('link', { name: 'Open completed report' }).click();
  const observations = [];
  for (const expectedCache of [false, true]) {
    const queued = page.waitForResponse((r) => r.url().endsWith('/jobs/artifacts/explain') && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Queue SHAP explanation', exact: true }).click();
    const artifactResponse = await queued; expect(artifactResponse.status()).toBe(202); const job = await artifactResponse.json();
    const article = page.locator('article').filter({ hasText: '#' + job.id.slice(0, 8) });
    await expect(article.getByRole('button', { name: 'View SHAP Explanation', exact: true })).toBeVisible({ timeout: 90000 });
    await article.getByRole('button', { name: 'View SHAP Explanation', exact: true }).click();
    const explanation = page.getByRole('region', { name: 'SHAP explanation', exact: true });
    await expect(explanation).toContainText('19 feature contributions');
    await expect(explanation).toContainText('Baseline score');
    await expect(explanation).toContainText('Final model score');
    await expect(explanation).toContainText('No statistical confidence interval');
    await page.getByLabel('Visible SHAP factors').selectOption('19');
    const bars = page.getByLabel('SHAP waterfall contributions').getByRole('button');
    await expect(bars).toHaveCount(19); await bars.first().click();
    const result = await api(page, `jobs/${job.id}/result`);
    expect(result.status).toBe(200); expect(result.data.original_report_changed).toBe(false);
    expect(result.data.assessment.cache_hit).toBe(expectedCache);
    expect(result.data.assessment.shap.contributions).toHaveLength(19);
    expect(result.data.assessment.shap.additivity_error).toBeLessThan(1e-5);
    observations.push({ job: job.id, cache_hit: expectedCache, contributions: 19, additivity_error: result.data.assessment.shap.additivity_error });
    fs.writeFileSync(path.join(evidence, 'browser-shap-computations.json'), JSON.stringify(observations, null, 2));
    const downloadEvent = page.waitForEvent('download');
    await panel(page).getByRole('button', { name: 'Download explanation JSON' }).click();
    const download = await downloadEvent;
    const json = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
    expect(json.assessment.shap.contributions).toHaveLength(19);
    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 }); await noOverflow(page);
      if (!expectedCache) await page.screenshot({ path: `../docs/test-results/job-ux-shap-${width}.png`, fullPage: true });
    }
    const accessibility = await new AxeBuilder({ page }).include('#background-jobs').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(accessibility.violations.map((r) => r.id)).toEqual([]);
    await page.goto(`/dashboard?job=${job.id}&view=explanation`);
    await expect(page.getByRole('region', { name: 'SHAP explanation', exact: true })).toContainText('19 feature contributions');
    const other = await browser.newContext();
    try { const otherPage = await other.newPage(); await login(otherPage, 1); expect((await api(otherPage, `jobs/${job.id}`)).status).toBe(404); expect((await api(otherPage, `jobs/${job.id}/result`)).status).toBe(404); } finally { await other.close(); }
    await page.goto(`/results/${scan.id}`);
  }
  fs.writeFileSync(path.join(evidence, 'browser-shap-computations.json'), JSON.stringify(observations, null, 2));
  expect(errors).toEqual([]);
});
