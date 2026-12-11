import { test, expect } from '@playwright/test';

test.use({ launchOptions: { args: ['--disable-webgl', '--disable-3d-apis'] } });

test('without WebGL, a card points to the demo video instead of a blank page', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByText('Through the Frame needs WebGL. Watch the demo video instead.')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('link', { name: 'Watch the demo' })).toBeVisible();
  // a real destination, not a placeholder
  await expect(page.getByRole('link', { name: 'Watch the demo' })).toHaveAttribute('href', /^https:\/\//);
  await expect(page.locator('canvas')).toHaveCount(0);
});
