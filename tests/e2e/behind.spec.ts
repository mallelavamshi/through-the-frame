import { test, expect } from '@playwright/test';
import { boot, enterWorld } from './helpers';

test('Behind the Frame shows the V2Fun chain for each world and closes with Esc without leaving', async ({ page }) => {
  await boot(page, '?stub=1');
  await page.getByRole('button', { name: 'Behind the Frame' }).click();
  const panel = page.getByRole('dialog', { name: 'Behind the Frame' });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('tab')).toHaveText(['Van Gogh', 'Hokusai', 'Seurat']);

  // each step of the chain is a real image that loaded
  await panel.getByRole('tab', { name: 'Hokusai' }).click();
  await expect(panel.getByRole('tab', { name: 'Hokusai' })).toHaveAttribute('aria-selected', 'true');
  const steps = panel.locator('figure:visible img');
  await expect(steps).toHaveCount(6); // boat: image, model · rower: image, model, rig, motion
  await expect(panel.locator('img[src$="hokusai-rower1-motion.webp"]')).toBeVisible();
  // every step has actually loaded
  await expect
    .poll(() => steps.evaluateAll((imgs) => imgs.filter((i) => !(i as HTMLImageElement).complete || (i as HTMLImageElement).naturalWidth === 0).length), { timeout: 30_000 })
    .toBe(0);
  await expect(panel).toContainText('kneeling and rowing a boat with an oar');

  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  expect(await page.evaluate(() => window.__ttf.state())).toBe('gallery');
});

test('inside a world, Behind the Frame opens on that world\'s tab', async ({ page }) => {
  await boot(page, '?stub=1');
  await enterWorld(page, 'seurat');
  await page.getByRole('button', { name: 'Behind the Frame' }).click();
  const panel = page.getByRole('dialog', { name: 'Behind the Frame' });
  await expect(panel.getByRole('tab', { name: 'Seurat' })).toHaveAttribute('aria-selected', 'true');
  await expect(panel.locator('img[src$="seurat-parasol_lady-rig.webp"]')).toBeVisible();
  // Esc closes the panel first; the visitor stays in the world
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  expect(await page.evaluate(() => window.__ttf.state())).toBe('world');
});
