import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e', workers: 1, retries: 0, timeout: 90000,
  expect: { timeout: 15000 },
  outputDir: process.env.DEPTRUST_BROWSER_OUTPUT || './test-results',
  reporter: [['list'], ['json', { outputFile: process.env.DEPTRUST_BROWSER_REPORT || '../docs/test-results/phase4-browser.json' }]],
  use: { baseURL: process.env.DEPTRUST_BROWSER_BASE_URL || 'http://localhost:5173', channel: 'msedge', headless: true,
    trace: 'off', screenshot: 'off', video: 'off', reducedMotion: 'reduce' },
});
