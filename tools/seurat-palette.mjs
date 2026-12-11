// How close the Seurat world's colour is to the painting: renders the world's start view on the real GPU at
// 1920×1080 and compares mean colour, brightness and saturation, plus a side-by-side image for the eye
// (submission/seurat-vs-painting.jpg). The vite dev server must be running.
import { chromium } from 'playwright';
import sharp from 'sharp';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const base = process.env.BASE_URL ?? 'http://localhost:5173/through-the-frame/';

async function stats(input) {
  const { data, info } = await sharp(input).resize(480, 270, { fit: 'cover' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let r = 0, g = 0, b = 0, sat = 0, lum = 0;
  const n = info.width * info.height;
  for (let i = 0; i < data.length; i += 3) {
    const R = data[i], G = data[i + 1], B = data[i + 2];
    r += R; g += G; b += B;
    const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
    sat += mx ? (mx - mn) / mx : 0;
    lum += 0.2126 * R + 0.7152 * G + 0.0722 * B;
  }
  return { mean: [r / n, g / n, b / n].map(Math.round), lum: Math.round(lum / n), sat: +(sat / n).toFixed(3) };
}

const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(base + '?intro=0&fx=full');
await page.waitForSelector('body[data-app-ready]', { state: 'attached' });
await page.mouse.click(5, 5);
await page.evaluate(() => window.__ttf.enter('seurat'));
await page.waitForFunction(() => window.__ttf.state() === 'world', null, { timeout: 120_000 });
await page.waitForTimeout(3000);
await page.evaluate(() => window.__ttf.debug.pose([0.8, 1.6, 4.5], [-1.5, 1.5, -12], 55));
await page.waitForTimeout(1500);
await page.evaluate(() => document.querySelectorAll('.btn, .back, .quality, .sound-toggle, .behind-open').forEach((e) => (e.style.visibility = 'hidden')));
const shot = await page.screenshot({ type: 'png' });
await browser.close();

const paint = path.join(ROOT, 'public', 'paintings', 'seurat.jpg');
const [a, b] = await Promise.all([stats(paint), stats(shot)]);
console.log('painting', JSON.stringify(a));
console.log('world   ', JSON.stringify(b));
const half = async (input) => sharp(input).resize(960, 540, { fit: 'cover' }).toBuffer();
await sharp({ create: { width: 1920, height: 540, channels: 3, background: '#000' } })
  .composite([{ input: await half(paint), left: 0, top: 0 }, { input: await half(shot), left: 960, top: 0 }])
  .jpeg({ quality: 90 })
  .toFile(path.join(ROOT, 'submission', 'seurat-vs-painting.jpg'));
// and a 1:1 detail of each, to compare the dots themselves
const detail = async (input, left, top) => sharp(input).extract({ left, top, width: 640, height: 360 }).toBuffer();
await sharp({ create: { width: 1280, height: 360, channels: 3, background: '#000' } })
  .composite([{ input: await detail(paint, 900, 700), left: 0, top: 0 }, { input: await detail(shot, 1100, 560), left: 640, top: 0 }])
  .jpeg({ quality: 92 })
  .toFile(path.join(ROOT, 'submission', 'seurat-detail.jpg'));
console.log('wrote submission/seurat-vs-painting.jpg and seurat-detail.jpg');
