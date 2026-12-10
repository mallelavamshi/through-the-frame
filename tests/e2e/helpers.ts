import { expect, type Page } from '@playwright/test';

export interface TTF {
  state(): string;
  debug: {
    paintings(): { id: string; loaded: boolean }[];
    centerPixel(): number[];
    screenPos(id: string): { x: number; y: number };
    entries(): number;
    activeClip(objectName: string): string | null;
    cameraXZ(): { x: number; z: number };
    bounds(): { center: [number, number]; radius: number } | null;
    hotspotScreenPos(id: string): { x: number; y: number } | null;
  };
}
declare global { interface Window { __ttf: TTF } }

export async function boot(page: Page, query = '') {
  await page.goto('./' + query);
  await expect(page.locator('body[data-app-ready]')).toBeAttached({ timeout: 10_000 });
  await expect.poll(() => page.evaluate(() => window.__ttf.debug.paintings().every((p) => p.loaded)), { timeout: 10_000 }).toBe(true);
  // dismiss the intro card
  await page.mouse.click(5, 5);
}

export async function enterWorld(page: Page, id: string) {
  const p = await page.evaluate((i) => window.__ttf.debug.screenPos(i), id);
  await page.mouse.click(p.x, p.y);
  await expect.poll(() => page.evaluate(() => window.__ttf.state()), { timeout: 20_000 }).toBe('world');
}

export async function exitWorld(page: Page) {
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => window.__ttf.state()), { timeout: 15_000 }).toBe('gallery');
}
