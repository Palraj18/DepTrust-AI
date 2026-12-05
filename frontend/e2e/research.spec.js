import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

for (const width of [390, 1440]) for (const theme of ['light', 'dark']) {
  test(`recorded research, expandable metrics and screenshot ${width}px ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript((value) => localStorage.setItem('deptrust.ui.preferences', JSON.stringify({ theme: value, reducedMotion: 'always' })), theme);
    const response = await page.request.get('/api/v1/research');
    expect(response.ok()).toBe(true);
    const recorded = await response.json();
    expect(recorded.scope).toBe('public_reproducible_research_aggregates');
    await page.goto('/research');
    await expect(page.getByRole('heading', { name: 'Research & evidence' })).toBeVisible();
    await expect(page.getByText('Historical hallucination classifier remains unavailable', { exact: true })).toBeVisible();
    await expect(page.getByText(`${recorded.controls.passed} of ${recorded.controls.checks} controlled checks passed`, { exact: false })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Phase 9.1: ecosystem-specific research previews' })).toBeVisible();
    await expect(page.getByText(/Active scan-time model: synthetic-naming-v1/)).toBeVisible();
    await expect(page.getByRole('region', { name: 'PyPI: same 201-row eligible holdout' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'npm: same 452-row eligible holdout' })).toBeVisible();
    await expect(page.getByText(/Genuine SHAP for the selected PyPI Extra Trees preview/)).toBeVisible();
    await expect(page.getByRole('img', { name: /^Candidate names:/ })).toBeVisible();
    await page.screenshot({ path: `../docs/test-results/${process.env.DEPTRUST_SCREENSHOT_PREFIX || ""}phase5-research-${width}-${theme}.png`, fullPage: true });
    await page.getByText('Additional metrics and 1 / 10 / 50-name performance study', { exact: true }).click();
    await expect(page.getByRole('columnheader', { name: 'False negative rate', exact: true })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Partial scans', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.getByText('Provenance, reproducibility and limitations', { exact: true }).click();
    await expect(page.getByText(/Combining registry checks and Random Forest is established prior work/)).toBeVisible();
    await page.getByRole('region', { name: 'Scaling latency table' }).focus();
    await expect(page.getByRole('region', { name: 'Scaling latency table' })).toBeFocused();
    const accessibility = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(accessibility.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual([]);
  });
}
