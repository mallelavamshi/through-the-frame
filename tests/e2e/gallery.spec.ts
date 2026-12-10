import { test, expect } from '@playwright/test';
import './helpers';

test('gallery shows three loaded paintings and is not a black screen', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('body[data-app-ready]')).toBeAttached({ timeout: 10_000 });
  await expect.poll(async () => page.evaluate(() => window.__ttf?.debug.paintings().filter((p) => p.loaded).length ?? 0), { timeout: 10_000 }).toBe(3);
  const ids = await page.evaluate(() => window.__ttf.debug.paintings().map((p) => p.id).sort());
  expect(ids).toEqual(['hokusai', 'seurat', 'vangogh']);
  await page.waitForTimeout(500);
  const shot = await page.screenshot({ path: 'test-results/gallery.png' });
  expect(shot.byteLength).toBeGreaterThan(50_000);
  // centre of the viewport is the Van Gogh painting: must not be pure black
  const px = await page.evaluate(() => window.__ttf.debug.centerPixel());
  expect(px[0] + px[1] + px[2]).toBeGreaterThan(30);
  await expect(page.getByText('Click a painting to step inside')).toBeVisible();
  // a bright, warm gallery: the whole view (walls, floor, paintings) averages well above a dim room
  const all = await page.evaluate(() => window.__ttf.debug.centerPixel(600));
  const lum = 0.2126 * all[0] + 0.7152 * all[1] + 0.0722 * all[2];
  expect(lum).toBeGreaterThan(85);
});
