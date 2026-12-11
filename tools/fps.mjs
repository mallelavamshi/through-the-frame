// Frames per second in the gallery and each world, on the real GPU, at 1920×1080 (vite dev server must be running).
import { chromium } from 'playwright';

const base = process.env.BASE_URL ?? 'http://localhost:5173/through-the-frame/';
const worlds = process.argv.slice(2).length ? process.argv.slice(2) : ['vangogh', 'hokusai', 'seurat'];
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const fps = () => page.evaluate(() => new Promise((res) => {
  let n = 0; const t0 = performance.now();
  const tick = () => { n++; if (performance.now() - t0 < 5000) requestAnimationFrame(tick); else res(n / ((performance.now() - t0) / 1000)); };
  requestAnimationFrame(tick);
}));
// the museum front, while it waits for the click
await page.goto(base);
await page.waitForSelector('.enter-prompt');
await page.waitForTimeout(1000);
console.log('museum front', (await fps()).toFixed(1), 'fps');
await page.goto(base + '?intro=0');
await page.waitForSelector('body[data-app-ready]');
await page.mouse.click(5, 5);
await page.waitForTimeout(2000);
console.log('gallery', (await fps()).toFixed(1), 'fps');
for (const w of worlds) {
  const p = await page.evaluate((i) => window.__ttf.debug.screenPos(i), w);
  await page.mouse.click(p.x, p.y);
  await page.waitForFunction(() => window.__ttf.state() === 'world', null, { timeout: 120_000 });
  await page.waitForTimeout(2000);
  console.log(w, (await fps()).toFixed(1), 'fps', JSON.stringify(await page.evaluate(() => window.__ttf.debug.quality?.())));
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__ttf.state() === 'gallery', null, { timeout: 60_000 });
  await page.waitForTimeout(1000);
}
await browser.close();
