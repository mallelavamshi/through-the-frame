import { test, expect } from '@playwright/test';
import { boot, enterWorld, exitWorld } from './helpers';

// software rendering: a smaller window keeps each frame under a second
test.use({ viewport: { width: 1280, height: 720 } });
test.setTimeout(420_000);

test('Seurat world: dotted lawn and river, the angler reacts when clicked, walking stays in bounds, Esc returns', async ({ page }) => {
  await boot(page);
  await enterWorld(page, 'seurat', 240_000);
  // the whole crowd of the painting, not just the strolling couple, the girl and the angler
  expect(await page.evaluate(() => window.__ttf.debug.world('people'))).toBeGreaterThanOrEqual(30);
  await page.screenshot({ path: 'test-results/seurat-start.png' });

  const look = (target: [number, number, number]) =>
    page.evaluate((t) => {
      window.__ttf.debug.pose([0.8, 1.6, 4.5], t);
      window.__ttf.debug.centerPixel();
      // average a patch: any single pixel is one dot, which may be a deliberate complementary accent
      return window.__ttf.debug.centerPixel(24);
    }, target);

  // the Seine on the left is blue-violet; the sunlit lawn ahead is yellow-green
  const river = await look([-30, -0.4, -12]);
  expect(river[2]).toBeGreaterThan(river[1]);
  const lawn = await look([-3.5, 0, -9]);
  expect(lawn[1]).toBeGreaterThan(lawn[2] + 20);

  // the angler at the water's edge: click her and she straightens up, then fishes on
  // (she stands still, so the click lands even at software-GL frame rates)
  await page.evaluate(() => window.__ttf.debug.pose([0.8, 1.6, 4.5], [-7.3, 1.0, -7]));
  await page.evaluate(() => window.__ttf.debug.centerPixel());
  const h = await page.evaluate(() => window.__ttf.debug.hotspotScreenPos('fisher'));
  expect(h).not.toBeNull();
  await page.mouse.click(h!.x, h!.y);
  await expect.poll(() => page.evaluate(() => window.__ttf.debug.world('clip', 'fisher')), { timeout: 30_000 }).toBe('idle');
  await expect.poll(() => page.evaluate(() => window.__ttf.debug.world('clip', 'fisher')), { timeout: 120_000 }).toBe('fish');

  // hold W: the visitor walks but never leaves the walkable disc
  await page.keyboard.down('w');
  await page.waitForTimeout(3000);
  await page.keyboard.up('w');
  const [p, b] = await page.evaluate(() => [window.__ttf.debug.avatarXZ(), window.__ttf.debug.bounds()!] as const);
  expect(Math.hypot(p.x - b.center[0], p.z - b.center[1])).toBeLessThanOrEqual(b.radius + 0.01);

  await exitWorld(page, 120_000);
});
