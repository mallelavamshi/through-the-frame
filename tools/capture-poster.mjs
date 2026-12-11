// Captures public/poster.jpg: the museum front exactly as the live scene first shows it, without the buttons, at
// 2560×1080 so that, sized by height like the 3D view, it covers screens from 4:3 to 21:9. Real GPU; vite dev server running.
import { chromium } from 'playwright';
import sharp from 'sharp';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const base = process.env.BASE_URL ?? 'http://localhost:5173/v2fun-museum/';
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 2560, height: 1080 }, deviceScaleFactor: 1 });
await page.goto(base + '?hold=1');
await page.addStyleTag({ content: '.enter-prompt, .btn, .quality, .sound-toggle, .behind-open, #headset, #vr-badge { display: none !important; }' });
await page.waitForSelector('body[data-app-ready]', { state: 'attached', timeout: 60_000 });
await page.waitForSelector('#poster', { state: 'detached', timeout: 60_000 });
await page.waitForTimeout(1500);
const png = await page.screenshot({ type: 'png' });
await browser.close();
const out = path.join(ROOT, 'public', 'poster.jpg');
const info = await sharp(png).jpeg({ quality: 72, progressive: true, mozjpeg: true }).toFile(out);
console.log(`wrote ${out} (${info.width}×${info.height}, ${(info.size / 1024).toFixed(0)} KB)`);
