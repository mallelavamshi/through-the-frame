import { test, expect } from '@playwright/test';

test('if the app itself fails to start, the "watch the demo" card shows instead of a blank page', async ({ page }) => {
  await page.route(/\/src\/app\.ts/, (r) => r.abort());
  await page.goto('./');
  await expect(page.getByRole('link', { name: 'Watch the demo' })).toBeVisible({ timeout: 15_000 });
});
