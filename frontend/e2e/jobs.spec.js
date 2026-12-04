import fs from 'node:fs';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const fixture = new URL('../../backend/.phase4-test-accounts.json', import.meta.url);
const screenshotPrefix = process.env.DEPTRUST_SCREENSHOT_PREFIX || '';
test.skip(process.env.DEPTRUST_LIVE_BROWSER !== '1' || !fs.existsSync(fixture), 'Reserved live accounts required.');
async function login(page, index = 0) {
  const account = JSON.parse(fs.readFileSync(fixture, 'utf8')).accounts[index];
  await page.goto('/auth/login');
  await page.getByLabel('Email address').fill(account.email);
  await page.getByLabel('Password', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

for (const width of [390, 768, 1440]) for (const theme of ['light', 'dark']) {
  test(`durable queue, refresh, live completion, private report and responsive job controls ${width} ${theme}`, async ({ page }) => {
    test.setTimeout(150000);
    await page.setViewportSize({ width, height: 1000 });
    await page.addInitScript((theme) => localStorage.setItem('deptrust.ui.preferences', JSON.stringify({ theme, reducedMotion: 'always' })), theme);
    const errors = []; const streams = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => { if (request.url().includes('/events')) streams.push({ url: request.url(), hasAuthorization: Boolean(request.headers().authorization) }); });
    await login(page); await page.goto('/scanner');
    await page.getByLabel(/Run this scan in the background/).check();
    await page.locator('#pkg-name-0').fill('react'); await page.locator('#pkg-ver-0').fill('18.2.0');
    const queued = page.waitForResponse((r) => r.url().endsWith('/api/v1/jobs/manual') && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Scan Packages', exact: true }).click();
    const response = await queued; expect(response.status()).toBe(202); const job = await response.json();
    await expect(page).toHaveURL(new RegExp(`/dashboard\\?job=${job.id}`));
    await page.reload();
    const article = page.locator('article').filter({ hasText: '#' + job.id.slice(0, 8) });
    await expect(article.getByRole('link', { name: 'Open completed report' })).toBeVisible({ timeout: 100000 });
    expect(streams.some((r) => r.hasAuthorization)).toBe(true);
    expect(streams.every((r) => !r.url.includes('?'))).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.screenshot({ path: `../docs/test-results/${screenshotPrefix}phase8-jobs-${width}-${theme}.png`, fullPage: true });
    const axe = await new AxeBuilder({ page }).include('#background-jobs').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(axe.violations.map((r) => r.id)).toEqual([]);
    await article.getByRole('link', { name: 'Open completed report' }).click();
    await expect(page).toHaveURL(new RegExp('/results/' + job.report_id + '$|/results/' + job.id + '$'));
    await expect(page.getByText('Saved report · original evidence')).toBeVisible();
    if (width === 390 && theme === 'light') {
      const queuedArtifact = page.waitForResponse((r) => r.url().endsWith('/api/v1/jobs/artifacts/explain') && r.request().method() === 'POST');
      await page.getByRole('button', { name: 'Queue SHAP explanation', exact: true }).click();
      const artifactResponse = await queuedArtifact; expect(artifactResponse.status()).toBe(202);
      const artifactJob = await artifactResponse.json();
      const artifactRow = page.locator('article').filter({ hasText: '#' + artifactJob.id.slice(0, 8) });
      await expect(artifactRow.getByRole('button', { name: 'Download explanation' })).toBeVisible({ timeout: 60000 });
      const check = await page.evaluate(async (id) => {
        const session = JSON.parse(localStorage.getItem('deptrust.auth.v1'));
        const response = await fetch(`/api/v1/jobs/${id}/result`, { headers: { Authorization: 'Bearer ' + session.access_token } });
        const data = await response.json();
        return { status: response.status, version: data.assessment?.model_version, error: data.assessment?.shap?.additivity_error, originalUnchanged: data.original_report_changed === false };
      }, artifactJob.id);
      expect(check.status).toBe(200); expect(check.version).toBe('synthetic-naming-v1'); expect(check.error).toBeLessThan(1e-5); expect(check.originalUnchanged).toBe(true);
    }
    expect(errors).toEqual([]);
  });
}

test('standard user is refused administrative UI and data', async ({ page }) => {
  await login(page); await page.goto('/admin');
  await expect(page.getByText('Administrator access required')).toBeVisible();
  const status = await page.evaluate(async () => {
    const session = JSON.parse(localStorage.getItem('deptrust.auth.v1'));
    return (await fetch('/api/v1/admin/overview', { headers: { Authorization: 'Bearer ' + session.access_token } })).status;
  });
  expect(status).toBe(403);
});

test('owner cancels queued work and retries a retained failed input after refresh', async ({ page }) => {
  test.setTimeout(150000);
  const jobs = JSON.parse(fs.readFileSync(new URL('../../.runtime/phase8-browser-fixtures.json', import.meta.url), 'utf8'));
  await login(page); await page.goto(`/dashboard?job=${jobs.cancel}`);
  const cancelRow = page.locator('article').filter({ hasText: '#' + jobs.cancel.slice(0, 8) });
  await cancelRow.getByRole('button', { name: 'Request cancellation' }).click();
  await expect(cancelRow).toContainText('cancelled');
  await page.goto(`/dashboard?job=${jobs.retry}`);
  const oldRow = page.locator('article').filter({ hasText: '#' + jobs.retry.slice(0, 8) });
  const response = page.waitForResponse((r) => r.url().endsWith(`/api/v1/jobs/${jobs.retry}/retry`));
  await oldRow.getByRole('button', { name: 'Retry job', exact: true }).click();
  const retried = await response; expect(retried.status()).toBe(202); const replacement = await retried.json();
  expect(replacement.id).not.toBe(jobs.retry);
  await expect(page).toHaveURL(new RegExp(`job=${replacement.id}`)); await page.reload();
  const newRow = page.locator('article').filter({ hasText: '#' + replacement.id.slice(0, 8) });
  await expect(newRow.getByRole('link', { name: 'Open completed report' })).toBeVisible({ timeout: 100000 });
  await expect(page.locator('article').filter({ hasText: '#' + jobs.retry.slice(0, 8) })).toContainText('failed');
});

test('trusted fixture administrator sees real overview, job filtering, user search and audit', async ({ page }) => {
  test.setTimeout(120000); await page.setViewportSize({ width: 390, height: 1000 });
  await login(page, 1); await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Administration', exact: true })).toBeVisible();
  await expect(page.getByText('Registered users', { exact: true })).toBeVisible();
  await page.screenshot({ path: `../docs/test-results/${screenshotPrefix}phase8-admin-mobile.png`, fullPage: true });
  await page.getByRole('button', { name: 'jobs', exact: true }).click();
  await page.getByLabel('Operational job status').selectOption('cancelled');
  await page.getByRole('button', { name: 'users', exact: true }).click();
  await page.getByLabel('Search users by email').fill(JSON.parse(fs.readFileSync(fixture, 'utf8')).accounts[0].email);
  await page.getByRole('button', { name: 'Search users', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Disable account' })).toBeVisible();
  await page.getByRole('button', { name: 'Change role', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Keep current state' }).click();
  await page.getByRole('button', { name: 'audit', exact: true }).click();
  await expect(page.getByText('Administrative audit events', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(axe.violations.map((r) => r.id)).toEqual([]);
});

test('real job polling continues during SSE failure and reconnects with authorization', async ({ page }) => {
  test.setTimeout(150000);
  let firstFailure = 0;
  const polls = [];
  const recovered = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/api/v1/jobs') && request.method() === 'GET') polls.push(Date.now());
  });
  await page.route('**/api/v1/jobs/*/events', async (route) => {
    if (!firstFailure) firstFailure = Date.now();
    if (Date.now() - firstFailure < 8000) await route.abort('failed');
    else { recovered.push(Boolean(route.request().headers().authorization)); await route.continue(); }
  });
  await login(page); await page.goto('/scanner');
  await page.getByLabel(/Run this scan in the background/).check();
  await page.locator('#pkg-name-0').fill('@types/is-number');
  await page.locator('#pkg-ver-0').fill('3.0.0');
  const queued = page.waitForResponse((response) => response.url().endsWith('/api/v1/jobs/manual') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Scan Packages', exact: true }).click();
  const response = await queued; expect(response.status()).toBe(202); const job = await response.json();
  await expect(page.getByText(/reconnecting; polling remains active/)).toBeVisible();
  await expect.poll(() => recovered.length, { timeout: 30000 }).toBeGreaterThan(0);
  expect(recovered.every(Boolean)).toBe(true);
  expect(polls.some((at) => at >= firstFailure + 4000)).toBe(true);
  const article = page.locator('article').filter({ hasText: '#' + job.id.slice(0, 8) });
  await expect(article.getByRole('link', { name: 'Open completed report' })).toBeVisible({ timeout: 100000 });
  await page.screenshot({ path: `../docs/test-results/${screenshotPrefix}phase8-polling-reconnect.png`, fullPage: true });
});
