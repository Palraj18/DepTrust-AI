import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';

test.skip(process.env.DEPTRUST_JOB_UX_BROWSER !== '1', 'Explicit local monitoring verification only.');
const root = path.resolve(import.meta.dirname, '../..');
function password(name) {
  const config = fs.readFileSync(path.join(root, 'infra/.env'), 'utf8');
  const folder = config.split(/\r?\n/).find((line) => line.replace(/^\uFEFF/, '').startsWith('DEPTRUST_INFRA_SECRET_DIR=')).split('=').slice(1).join('=');
  return fs.readFileSync(path.join(folder, name), 'utf8').trim();
}

test('real inference and SHAP outcomes are scraped and render in the protected Grafana dashboard', async ({ browser }) => {
  test.setTimeout(90000);
  const prometheus = await browser.newContext({ httpCredentials: { username: 'deptrust', password: password('prometheus_password') } });
  const grafana = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
  try {
    const targets = await prometheus.request.get('http://localhost:9090/api/v1/targets');
    expect(targets.status()).toBe(200);
    expect((await targets.json()).data.activeTargets.every((target) => target.health === 'up')).toBe(true);
    const auth = await grafana.request.post('http://localhost:13000/login', { data: { user: 'deptrust', password: password('grafana_password') } });
    expect(auth.status()).toBe(200);
    const config = await grafana.request.get('http://localhost:13000/api/dashboards/uid/deptrust-4');
    expect(config.status()).toBe(200);
    const dashboard = (await config.json()).dashboard;
    expect(dashboard.panels).toHaveLength(3);
    const evidence = { targets: (await targets.json()).data.activeTargets.map(({ labels, health }) => ({ labels, health })), queries: [] };
    for (const expr of [dashboard.panels[0].targets[0].expr, 'sum by(service,operation,outcome)(deptrust_ml_requests_total)']) {
      let data;
      await expect.poll(async () => {
        const response = await prometheus.request.get('http://localhost:9090/api/v1/query', { params: { query: expr } });
        expect(response.status()).toBe(200); data = await response.json();
        return data.data.result.filter((r) => r.metric.operation === 'shap').length;
      }, { timeout: 30000 }).toBeGreaterThanOrEqual(2);
      evidence.queries.push({ expr, result: data.data.result });
      for (const operation of ['inference', 'shap']) for (const outcome of ['computed', 'memory_cache']) {
        expect(data.data.result.some((r) => r.metric.operation === operation && r.metric.outcome === outcome && Number(r.value[1]) > 0)).toBe(true);
      }
    }
    fs.writeFileSync(path.join(root, 'research/phase8_1_job_ux/metrics-after.json'), JSON.stringify(evidence, null, 2));
    const page = await grafana.newPage();
    await page.goto('http://localhost:13000/d/deptrust-4?from=now-15m&to=now');
    const panels = page.getByTestId('data-testid panel content');
    await expect(panels).toHaveCount(3);
    for (const panel of await panels.all()) {
      await expect.poll(() => panel.locator('canvas').count(), { timeout: 20000 }).toBeGreaterThan(0);
      await expect(panel).not.toContainText('No data');
    }
    await expect(page.getByTestId('data-testid Panel data error message')).toHaveCount(0);
    await page.screenshot({ path: '../docs/test-results/job-ux-grafana-ml.png', fullPage: true });
  } finally { await prometheus.close(); await grafana.close(); }
});
