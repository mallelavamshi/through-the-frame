// The jump into each world must not freeze on a first visit: on the real GPU at 1920×1080, enter every world twice
// and fail if any frame after the world first appears takes longer than 250 ms (vite dev server must be running).
// A one-time pause is allowed only before that, while the jump's flash holds the screen white. Swiftshader, which
// the e2e suite runs on, compiles differently and cannot show this, so it lives here with the other GPU checks.
import { chromium } from 'playwright';

const base = process.env.BASE_URL ?? 'http://localhost:5173/through-the-frame/';
const worlds = process.argv.slice(2).length ? process.argv.slice(2) : ['vangogh', 'hokusai', 'seurat'];
const LIMIT = 250;
let failed = false;
for (const world of worlds) {
  const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(base + '?intro=0');
  await page.waitForSelector('body[data-app-ready]', { state: 'attached', timeout: 60_000 });
  await page.waitForFunction(() => window.__ttf.debug.paintings().every((p) => p.loaded), null, { timeout: 60_000 });
  await page.mouse.click(5, 5);
  await page.evaluate(() => {
    const w = window; w.__frames = []; let last = performance.now();
    const tick = (now) => { w.__frames.push([last, now - last, !!w.__ttf.debug.bounds()]); last = now; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  for (const visit of ['first', 'second']) {
    await page.evaluate(() => { window.__frames.length = 0; });
    const p = await page.evaluate((id) => window.__ttf.debug.screenPos(id), world);
    const clicked = await page.evaluate(() => performance.now());
    await page.mouse.click(p.x, p.y);
    await page.waitForFunction(() => window.__ttf.state() === 'world', null, { timeout: 180_000 });
    await page.waitForTimeout(1500);
    const frames = await page.evaluate(() => window.__frames);
    const shown = frames.findIndex((f) => f[2]);
    const pre = frames.slice(0, Math.max(shown, 0));
    const before = Math.max(0, ...pre.map((f) => f[1]));
    const at = pre.find((f) => f[1] === before);
    const after = Math.max(0, ...frames.slice(Math.max(shown, 0)).map((f) => f[1]));
    const ok = shown >= 0 && after <= LIMIT;
    if (!ok) failed = true;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${world} ${visit} visit: longest frame ${after | 0} ms once the world shows (${before | 0} ms before it, starting ${at ? ((at[0] - clicked) / 1000).toFixed(1) : '-'} s after the click; world shown ${((frames[shown]?.[0] ?? clicked) - clicked) / 1000 | 0} s after)`);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__ttf.state() === 'gallery', null, { timeout: 60_000 });
    await page.waitForTimeout(1000);
  }
  await browser.close();
}
process.exit(failed ? 1 : 0);
