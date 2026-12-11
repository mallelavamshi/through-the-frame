import { test, expect } from '@playwright/test';
import './helpers';

test('a world got ready while you stood in the gallery opens with no wait on the white', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto('./?intro=0');
  await expect(page.locator('body[data-app-ready]')).toBeAttached({ timeout: 30_000 });
  // stand still: the worlds are made ready behind the scenes, a little at a time
  await expect.poll(() => page.evaluate(() => window.__ttf.debug.prepared()), { timeout: 240_000, intervals: [2000] }).toContain('vangogh');
  await page.evaluate(() => {
    const w = window as unknown as { __waited: boolean };
    w.__waited = false;
    new MutationObserver(() => { if (document.querySelector('.settling')) w.__waited = true; }).observe(document.body, { childList: true });
  });
  const p = await page.evaluate(() => window.__ttf.debug.screenPos('vangogh'));
  await page.mouse.click(p.x, p.y);
  await expect.poll(() => page.evaluate(() => window.__ttf.state()), { timeout: 60_000 }).toBe('world');
  expect(await page.evaluate(() => (window as unknown as { __waited: boolean }).__waited)).toBe(false);
});
