import { test, expect } from '@playwright/test';
import { boot, enterWorld, exitWorld } from './helpers';

// software rendering: a smaller window keeps each frame under a second
test.use({ viewport: { width: 1280, height: 720 } });
test.setTimeout(420_000);

test('Van Gogh world: painted scene, wayfarers wave when clicked, walking stays in bounds, Esc returns', async ({ page }) => {
  await boot(page);
  await enterWorld(page, 'vangogh', 240_000);
  expect(await page.evaluate(() => window.__ttf.debug.world('walkers'))).toBe(2);
  // the visitor's avatar is there, and the keys drive it
  const av = await page.evaluate(() => window.__ttf.debug.avatar());
  expect(av).toMatchObject({ mode: 'follow', inScene: true });
  // standing on the ground, full height (not sunk into it)
  expect(Math.abs(av.feet - av.rootY)).toBeLessThan(0.12);
  // it rises from the landing crouch to full height
  await expect.poll(() => page.evaluate(() => { const a = window.__ttf.debug.avatar(); return a.head - a.feet; }), { timeout: 30_000 }).toBeGreaterThan(1.5);
  const spawn = await page.evaluate(() => window.__ttf.debug.avatarXZ());
  await page.screenshot({ path: 'test-results/vangogh-start.png' });

  // the sky is painted (blue), not the empty clear colour
  const sky = await page.evaluate(() => {
    window.__ttf.debug.pose([0.3, 1.6, 6], [0.3, 30, -10]);
    window.__ttf.debug.centerPixel();
    return window.__ttf.debug.centerPixel();
  });
  expect(sky[2]).toBeGreaterThan(sky[0] + 30);

  // look at the road and click the two late wayfarers: they wave, then walk on
  await page.evaluate(() => window.__ttf.debug.pose([0.3, 1.6, 6], [1.5, 0.8, -6]));
  await page.evaluate(() => window.__ttf.debug.centerPixel());
  const h = await page.evaluate(() => window.__ttf.debug.hotspotScreenPos('wayfarers'));
  expect(h).not.toBeNull();
  await page.mouse.click(h!.x, h!.y);
  await expect.poll(() => page.evaluate(() => window.__ttf.debug.world('clip', 0)), { timeout: 30_000 }).toBe('wave');
  await expect.poll(() => page.evaluate(() => window.__ttf.debug.world('clip', 1)), { timeout: 60_000 }).toBe('walk');

  // hold W: the visitor walks but never leaves the walkable disc
  await page.keyboard.down('w');
  await page.waitForTimeout(3000);
  await page.keyboard.up('w');
  const [p, b] = await page.evaluate(() => [window.__ttf.debug.avatarXZ(), window.__ttf.debug.bounds()!] as const);
  expect(Math.hypot(p.x - spawn.x, p.z - spawn.z)).toBeGreaterThan(0.5);
  expect(Math.hypot(p.x - b.center[0], p.z - b.center[1])).toBeLessThanOrEqual(b.radius + 0.01);

  await exitWorld(page, 120_000);
  expect(await page.evaluate(() => window.__ttf.debug.avatar())).toMatchObject({ mode: 'look', inScene: false });
});
