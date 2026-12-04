import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';

test.skip(process.env.DEPTRUST_MONITORING_BROWSER !== '1', 'Explicit local monitoring verification only.');
const root = path.resolve(import.meta.dirname, '../..');
const grafana = process.env.DEPTRUST_GRAFANA_URL || 'http://localhost:13000';

function password(name) {
  const config = fs.readFileSync(path.join(root, 'infra/.env'), 'utf8');
  const folder = config.split(/\r?\n/).find((line) => line.replace(/^\uFEFF/, '').startsWith('DEPTRUST_INFRA_SECRET_DIR=')).split('=').slice(1).join('=');
  return fs.readFileSync(path.join(folder, name), 'utf8').trim();
}

test('protected Prometheus has two healthy actual scrape targets', async ({ browser }) => {
  const context = await browser.newContext({ httpCredentials: { username: 'deptrust', password: password('prometheus_password') }, viewport: { width: 1440, height: 1000 } });
  try {
    const response = await context.request.get('http://localhost:9090/api/v1/targets');
    expect(response.status()).toBe(200);
    const targets = (await response.json()).data.activeTargets;
    expect(targets).toHaveLength(2);
    expect(targets.every((target) => target.health === 'up')).toBe(true);
    const page = await context.newPage();
    await page.goto('http://localhost:9090/targets');
    await expect(page.getByText('deptrust-api', { exact: false }).first()).toBeVisible();
    await page.screenshot({ path: '../docs/test-results/phase8-1-prometheus-targets.png', fullPage: true });
  } finally { await context.close(); }
});

test('five provisioned Grafana dashboards use the real authenticated Prometheus datasource', async ({ browser }) => {
  test.setTimeout(120000);
  const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
  try {
    const response = await context.request.post(`${grafana}/login`, { data: { user: 'deptrust', password: password('grafana_password') } });
    expect(response.status()).toBe(200);
    const health = await context.request.get(`${grafana}/api/datasources/uid/deptrust-prometheus/health`);
    expect(health.status()).toBe(200);
    expect((await health.json()).status).toBe('OK');
    const page = await context.newPage();
    for (let i = 1; i <= 5; i++) {
      const dashboard = await context.request.get(`${grafana}/api/dashboards/uid/deptrust-${i}`);
      expect(dashboard.status()).toBe(200);
      const data = await dashboard.json();
      await page.goto(`${grafana}/d/deptrust-${i}?from=now-30m&to=now`);
      await expect(page.getByText(data.dashboard.title, { exact: true }).first()).toBeVisible();
      const panels = page.getByTestId('data-testid panel content');
      await expect(panels).toHaveCount(data.dashboard.panels.length);
      for (const panel of await panels.all()) {
        await expect.poll(async () => await panel.locator('canvas').count() > 0 || (await panel.innerText()).trim() === 'No data', { timeout: 15000 }).toBe(true);
      }
      await expect(page.locator('canvas').first()).toBeVisible();
      for (const error of await page.getByTestId('data-testid Panel data error message').all()) {
        await expect(error).toHaveText('No data');
      }
      await expect(page.getByText('Panel plugin not found', { exact: false })).toHaveCount(0);
      await page.screenshot({ path: `../docs/test-results/phase8-1-grafana-${i}.png`, fullPage: true });
    }
  } finally { await context.close(); }
});
