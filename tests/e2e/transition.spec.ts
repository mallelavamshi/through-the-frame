import { test, expect } from '@playwright/test';
import { boot, enterWorld, exitWorld } from './helpers';

test('click a painting to enter its world, Esc to return', async ({ page }) => {
  await boot(page, '?stub=1');
  await enterWorld(page, 'vangogh');
  await expect(page.getByRole('button', { name: /back to gallery/i })).toBeVisible();
  await exitWorld(page);
  await expect(page.getByRole('button', { name: /back to gallery/i })).toBeHidden();
});

test('double-clicking a painting enters exactly once', async ({ page }) => {
  await boot(page, '?stub=1');
  const p = await page.evaluate(() => window.__ttf.debug.screenPos('seurat'));
  await page.mouse.dblclick(p.x, p.y);
  await page.mouse.click(p.x, p.y);
  await expect.poll(() => page.evaluate(() => window.__ttf.state()), { timeout: 45_000 }).toBe('world');
  expect(await page.evaluate(() => window.__ttf.debug.entries())).toBe(1);
});

test('Esc pressed mid-transition is ignored, no stuck state', async ({ page }) => {
  await boot(page, '?stub=1');
  const p = await page.evaluate(() => window.__ttf.debug.screenPos('hokusai'));
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => window.__ttf.state()), { timeout: 45_000 }).toBe('world');
});

test('world load failure shows error and returns', async ({ page }) => {
  await boot(page, '?stub=fail');
  const p = await page.evaluate(() => window.__ttf.debug.screenPos('vangogh'));
  await page.mouse.click(p.x, p.y);
  await expect(page.getByText("Couldn't load this world")).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: /back to gallery/i }).click();
  await expect.poll(() => page.evaluate(() => window.__ttf.state()), { timeout: 45_000 }).toBe('gallery');
  await expect(page.getByText("Couldn't load this world")).toBeHidden();
});

test('a note hotspot opens a card; resizing keeps the canvas full-window', async ({ page }) => {
  await boot(page, '?stub=1');
  await enterWorld(page, 'vangogh');
  const h = await page.evaluate(() => window.__ttf.debug.hotspotScreenPos('stub-note'));
  expect(h).not.toBeNull();
  await page.mouse.click(h!.x, h!.y);
  await expect(page.locator('.note-card')).toContainText('Stub note');
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.waitForTimeout(300);
  const size = await page.evaluate(() => { const c = document.querySelector('canvas')!; return { w: c.clientWidth, h: c.clientHeight }; });
  expect(size).toEqual({ w: 1366, h: 768 });
});

test('a world that is ready in time never shows the loading label over the jump', async ({ page }) => {
  await boot(page, '?stub=1');
  // the stub world loads in well under the dive and the first part of the tunnel
  await page.evaluate(() => {
    (window as unknown as { __sawProgress: boolean }).__sawProgress = false;
    new MutationObserver(() => {
      if (document.querySelector('.progress')) (window as unknown as { __sawProgress: boolean }).__sawProgress = true;
    }).observe(document.body, { childList: true });
  });
  await enterWorld(page, 'vangogh');
  expect(await page.evaluate(() => (window as unknown as { __sawProgress: boolean }).__sawProgress)).toBe(false);
});
