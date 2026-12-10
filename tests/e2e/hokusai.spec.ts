import { test, expect } from '@playwright/test';
import { boot, enterWorld, exitWorld } from './helpers';

// software rendering: a smaller window keeps each frame under a second
test.use({ viewport: { width: 1280, height: 720 } });
test.setTimeout(420_000);

test('Hokusai world: printed sea and sky, the rowers brace when clicked, walking stays on deck, Esc returns', async ({ page }) => {
  await boot(page);
  await enterWorld(page, 'hokusai', 240_000);
  // four in your boat, six in each of the other two
  expect(await page.evaluate(() => window.__ttf.debug.world('rowers'))).toBe(16);
  await page.screenshot({ path: 'test-results/hokusai-start.png' });

  const eye = await page.evaluate(() => window.__ttf.debug.bounds()!.eyeHeight);
  const look = (target: [number, number, number]) =>
    page.evaluate(([e, t]) => {
      window.__ttf.debug.pose([0.2, e, 3], t);
      window.__ttf.debug.centerPixel();
      return window.__ttf.debug.centerPixel();
    }, [eye, target] as const);

  // the sky is warm paper, not the clear colour
  const sky = await look([0, 40, -10]);
  expect(sky[0]).toBeGreaterThan(sky[2] + 20);
  // the great wave's face is Prussian blue
  const wave = await look([-22, 4, -24]);
  expect(wave[2]).toBeGreaterThan(wave[0] + 20);

  // click the rowers ahead of you: they brace, then row on
  await page.evaluate((e) => window.__ttf.debug.pose([0.2, e, 3], [0, -0.4, -4]), eye);
  await page.evaluate(() => window.__ttf.debug.centerPixel());
  const h = await page.evaluate(() => window.__ttf.debug.hotspotScreenPos('rowers'));
  expect(h).not.toBeNull();
  await page.mouse.click(h!.x, h!.y);
  await expect.poll(() => page.evaluate(() => window.__ttf.debug.world('clip', 0)), { timeout: 30_000 }).toBe('brace');
  await expect.poll(() => page.evaluate(() => window.__ttf.debug.world('clip', 0)), { timeout: 90_000 }).toBe('row');

  // hold W: you move along the deck but never step off the boat
  await page.keyboard.down('w');
  await page.waitForTimeout(3000);
  await page.keyboard.up('w');
  const [p, b] = await page.evaluate(() => [window.__ttf.debug.avatarXZ(), window.__ttf.debug.bounds()!] as const);
  expect(Math.hypot(p.x - b.center[0], p.z - b.center[1])).toBeLessThanOrEqual(b.radius + 0.01);

  await exitWorld(page, 120_000);
});
