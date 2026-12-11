// Share card: the gallery wall at 1200×630, rendered on the real GPU → public/og.jpg
import { chromium } from 'playwright';
import sharp from 'sharp';
const BASE = process.env.BASE ?? 'http://localhost:5173/v2fun-museum/';
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(`${BASE}?fx=full&intro=0`);
await page.locator('body[data-app-ready]').waitFor({ state: 'attached' });
await page.waitForFunction(() => window.__ttf.debug.paintings().every((p) => p.loaded));
await page.evaluate(() => {
  document.querySelectorAll('.intro, .quality, .sound-toggle, .behind-open, #vr-badge').forEach((e) => e.remove());
  window.__ttf.debug.pose([0, 1.65, 3.2], [0, 1.6, -4.5], 50);
});
await page.waitForTimeout(2500); // let the bench load and the frame settle
const png = await page.screenshot();
await sharp(png).jpeg({ quality: 84, mozjpeg: true }).toFile('public/og.jpg');
await browser.close();
console.log('public/og.jpg written');
