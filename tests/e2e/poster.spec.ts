import { test, expect } from '@playwright/test';
import './helpers';

test('the museum front shows as a picture at once, then gives way to the live scene', async ({ page }) => {
  await page.goto('./', { waitUntil: 'commit' });
  // before any 3D has started, there is already something to look at
  await expect(page.locator('#poster')).toBeVisible({ timeout: 5_000 });
  expect(await page.evaluate(() => document.body.dataset.appReady ?? null)).toBeNull();
  // once the museum is drawn, the picture fades away and the arrival plays on under it
  await expect(page.locator('#poster')).toHaveCount(0, { timeout: 90_000 });
  expect(await page.evaluate(() => window.__ttf.state())).toBe('intro');
  await expect(page.locator('.enter-prompt')).toBeVisible();
});

test('starting in the gallery, the picture of the front never covers it', async ({ page }) => {
  await page.goto('./?intro=0');
  await expect(page.locator('body[data-app-ready]')).toBeAttached({ timeout: 30_000 });
  await expect(page.locator('#poster')).toHaveCount(0);
});

test('clicking to enter while the picture is still up shows the live flight at once', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('body[data-app-ready]')).toBeAttached({ timeout: 30_000 });
  await expect(page.locator('.enter-prompt')).toBeVisible({ timeout: 30_000 });
  // the software renderer is still bringing in the statues and lamps, so the picture is still up
  await expect(page.locator('#poster')).toBeAttached();
  await page.mouse.click(640, 360);
  await expect(page.locator('#poster')).toHaveCount(0, { timeout: 2_000 });
});
