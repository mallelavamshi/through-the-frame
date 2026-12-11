import { test, expect } from '@playwright/test';
import './helpers';

const ready = async (page: import('@playwright/test').Page) => {
  await page.goto('./');
  await expect(page.locator('body[data-app-ready]')).toBeAttached({ timeout: 15_000 });
  // the software renderer is busy compiling the museum for a while: be patient
  await expect.poll(() => page.evaluate(() => window.__ttf.state()), { timeout: 30_000 }).toBe('intro');
  // the opening card ("put on the headset") opens by itself once the museum is ready
  await expect(page.locator('#headset')).toHaveCount(0, { timeout: 90_000 });
};
const z = (page: import('@playwright/test').Page) => page.evaluate(() => window.__ttf.debug.cameraXZ().z);

test('the page opens on the museum front, flies in on its own and hands over the gallery', async ({ page }) => {
  await ready(page);
  // looking at the facade from the plaza, far out in front of the gallery, asked to come in
  expect(await z(page)).toBeGreaterThan(30);
  await expect(page.locator('.enter-prompt')).toHaveText('Click to enter');
  await expect.poll(() => page.evaluate(() => window.__ttf.state()), { timeout: 150_000 }).toBe('gallery');
  expect(await z(page)).toBeCloseTo(3.4, 1);
  await expect(page.locator('.enter-prompt')).toHaveCount(0);
  await expect(page.locator('.intro h1')).toHaveText('V2Fun Museum');
});

test('the first click starts the flight (and the sound); a second click skips to the gallery', async ({ page }) => {
  await ready(page);
  const z0 = await z(page);
  await page.mouse.click(640, 360);
  await expect(page.locator('.enter-prompt')).toHaveCount(0);
  // flying, not skipped: still arriving, and moving in
  await expect.poll(() => z(page), { timeout: 8_000 }).toBeLessThan(z0 - 0.5);
  expect(await page.evaluate(() => window.__ttf.state())).toBe('intro');
  await page.mouse.click(640, 360);
  await expect.poll(() => page.evaluate(() => window.__ttf.state()), { timeout: 10_000 }).toBe('gallery');
  // the skip click did not also open a painting
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__ttf.state())).toBe('gallery');
});

test('a click held down while it skips the flight does not also open the painting under it', async ({ page }) => {
  // where Van Gogh hangs on screen once the gallery is handed over
  await page.goto('./?intro=0');
  await expect(page.locator('body[data-app-ready]')).toBeAttached({ timeout: 30_000 });
  const at = await page.evaluate(() => window.__ttf.debug.screenPos('vangogh'));
  await ready(page);
  const z0 = await z(page);
  await page.mouse.click(at.x, at.y);
  await expect.poll(() => z(page), { timeout: 8_000 }).toBeLessThan(z0 - 0.5);
  // press, and keep holding until the gallery has been handed over: the release lands on the painting
  await page.mouse.down();
  await expect.poll(() => page.evaluate(() => window.__ttf.state()), { timeout: 10_000 }).toBe('gallery');
  const now = await page.evaluate(() => window.__ttf.debug.screenPos('vangogh'));
  expect(Math.hypot(now.x - at.x, now.y - at.y)).toBeLessThan(20);
  await page.mouse.up();
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__ttf.state())).toBe('gallery');
});

test('Esc skips the arrival from the start', async ({ page }) => {
  await ready(page);
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => window.__ttf.state()), { timeout: 10_000 }).toBe('gallery');
  expect(await z(page)).toBeCloseTo(3.4, 1);
});
