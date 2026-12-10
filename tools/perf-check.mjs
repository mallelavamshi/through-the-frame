// First visit over a 10 Mbps line: time until the gallery is up (data-app-ready) and its
// paintings are in. Serves dist/ with `vite preview`; run `npm run build` first. Fails over 10 s.
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const PORT = 4173;
const URL = `http://localhost:${PORT}/through-the-frame/`;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { shell: true, stdio: 'ignore' });
try {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(URL)).ok) break; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: (10e6 / 8), uploadThroughput: (5e6 / 8) });
  const t0 = Date.now();
  await page.goto(URL);
  await page.locator('body[data-app-ready]').waitFor({ state: 'attached', timeout: 30_000 });
  const ready = (Date.now() - t0) / 1000;
  await page.waitForFunction(() => window.__ttf?.debug.paintings().every((p) => p.loaded), null, { timeout: 30_000 });
  const paintings = (Date.now() - t0) / 1000;
  console.log(`10 Mbps: app ready ${ready.toFixed(1)} s, paintings in ${paintings.toFixed(1)} s`);
  await browser.close();
  if (ready >= 10) { console.error('first frame too slow'); process.exitCode = 1; }
} finally {
  server.kill();
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(server.pid), '/t', '/f'], { stdio: 'ignore' });
}
