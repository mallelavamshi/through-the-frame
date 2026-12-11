import { expect, type Page } from '@playwright/test';

export interface TTF {
  state(): string;
  debug: {
    paintings(): { id: string; loaded: boolean }[];
    centerPixel(size?: number): number[];
    screenPos(id: string): { x: number; y: number };
    entries(): number;
    activeClip(objectName: string): string | null;
    cameraXZ(): { x: number; z: number };
    avatarXZ(): { x: number; z: number };
    avatar(): { source: string; mode: string; inScene: boolean; feet: number; head: number; rootY: number };
    bounds(): { center: [number, number]; radius: number; eyeHeight: number } | null;
    hotspotScreenPos(id: string): { x: number; y: number } | null;
    pose(position: [number, number, number], target: [number, number, number], fov?: number): void;
    quality(): { pixelRatio: number; postFx: string; current: number };
    world(name: string, ...args: unknown[]): unknown;
    /** Worlds made ready (loaded, compiled, drawn once) and opening with no wait. */
    prepared(): string[];
  };
}
declare global { interface Window { __ttf: TTF } }

export async function boot(page: Page, query = '') {
  // tests start in the gallery: skip the museum arrival
  await page.goto('./' + (query ? `${query}&intro=0` : '?intro=0'));
  await expect(page.locator('body[data-app-ready]')).toBeAttached({ timeout: 10_000 });
  await expect.poll(() => page.evaluate(() => window.__ttf.debug.paintings().every((p) => p.loaded)), { timeout: 10_000 }).toBe(true);
  // dismiss the intro card
  await page.mouse.click(5, 5);
}

/** Real worlds compile heavy shaders; under the software renderer tests use, entering takes a while. */
export async function enterWorld(page: Page, id: string, timeout = 45_000) {
  const p = await page.evaluate((i) => window.__ttf.debug.screenPos(i), id);
  await page.mouse.click(p.x, p.y);
  await expect.poll(() => page.evaluate(() => window.__ttf.state()), { timeout }).toBe('world');
}

export async function exitWorld(page: Page, timeout = 45_000) {
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => window.__ttf.state()), { timeout }).toBe('gallery');
}
