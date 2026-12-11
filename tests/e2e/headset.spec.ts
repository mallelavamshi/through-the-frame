import { test, expect } from '@playwright/test';
import './helpers';

test('the page opens on the headset card with the sound prompt, then opens onto the museum front', async ({ page }) => {
  await page.goto('./', { waitUntil: 'commit' });
  const card = page.locator('#headset');
  await expect(card).toBeVisible({ timeout: 3_000 });
  await expect(card).toContainText("Let's put on our VR headset");
  await expect(card).toContainText('simulated');
  await expect(card).toContainText('sound');
  // the lenses open once the museum is ready (slowly, on the software renderer), and only then the wait to enter starts
  await expect(card).toHaveCount(0, { timeout: 90_000 });
  await expect(page.locator('.enter-prompt')).toBeVisible();
  expect(await page.evaluate(() => window.__ttf.state())).toBe('intro');
  await expect(page.locator('#vr-badge')).toHaveText('Simulated VR headset view');
});

test('a click on the card opens the museum at once, without also starting the flight', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('body[data-app-ready]')).toBeAttached({ timeout: 30_000 });
  await expect(page.locator('#headset')).toBeVisible();
  await page.mouse.click(640, 360);
  await expect(page.locator('#headset')).toHaveCount(0, { timeout: 3_000 });
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__ttf.state())).toBe('intro');
  await expect(page.locator('.enter-prompt')).toBeVisible();
  await expect(page.locator('#vr-badge')).toBeVisible();
});

test('starting in the gallery skips the card; the badge still says what you are seeing', async ({ page }) => {
  await page.goto('./?intro=0');
  await expect(page.locator('body[data-app-ready]')).toBeAttached({ timeout: 30_000 });
  await expect(page.locator('#headset')).toHaveCount(0);
  await expect(page.locator('#vr-badge')).toHaveText('Simulated VR headset view');
});
