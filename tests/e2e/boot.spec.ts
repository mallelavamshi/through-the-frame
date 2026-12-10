import { test, expect } from '@playwright/test';

test('app boots and renders its first frame within 10 s with no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  const t0 = Date.now();
  await page.goto('./');
  await expect(page.locator('body[data-app-ready]')).toBeAttached({ timeout: 10_000 });
  expect(Date.now() - t0).toBeLessThan(10_000);
  await expect(page.locator('canvas')).toBeVisible();
  expect(errors).toEqual([]);
});
