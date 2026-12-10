import { test, expect } from '@playwright/test';
import { boot } from './helpers';

test('the quality switch flips between light and full rendering', async ({ page }) => {
  await boot(page);
  // the software renderer these tests use starts on light rendering
  const toggle = page.getByRole('button', { name: /^Quality: / });
  await expect(toggle).toHaveText('Quality: Low');
  await toggle.click();
  await expect(page).toHaveURL(/fx=full/);
  await expect(page.locator('body[data-app-ready]')).toBeAttached({ timeout: 10_000 });
  expect(await page.evaluate(() => window.__ttf.debug.quality().postFx)).toBe('full');
  await expect(page.getByRole('button', { name: /^Quality: / })).toHaveText('Quality: High');
});
