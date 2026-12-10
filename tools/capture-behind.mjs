// Behind the Frame stills: for one object and one character per world, the V2Fun chain
// AI image → 3D model → auto-rig → motion, as public/behind/<world>-<asset>-<step>.webp (≤ 300 KB).
// Needs the dev server (npm run dev). Renders on the real GPU through ANGLE D3D11.
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdir, stat } from 'node:fs/promises';

const BASE = process.env.BASE ?? 'http://localhost:5173/through-the-frame/';
export const CHAIN = [
  { world: 'vangogh', asset: 'cypress' },
  { world: 'vangogh', asset: 'walker1', clip: 'walk' },
  { world: 'hokusai', asset: 'boat' },
  { world: 'hokusai', asset: 'rower1', clip: 'row' },
  { world: 'seurat', asset: 'dog' },
  { world: 'seurat', asset: 'parasol_lady', clip: 'stroll' },
];

await mkdir('public/behind', { recursive: true });
const out = (w, a, s) => `public/behind/${w}-${a}-${s}.webp`;
const webp = (input, file) => sharp(input).resize(640, 640, { fit: 'inside' }).webp({ quality: 78 }).toFile(file);

const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 760, height: 760 } });
page.on('pageerror', (e) => console.error('page error:', e.message));
for (const { world, asset, clip } of CHAIN) {
  await webp(`raw/api/${world}-${asset}-image.png`, out(world, asset, 'source'));
  const steps = clip ? ['model', 'rig', 'motion'] : ['model'];
  for (const step of steps) {
    const q = new URLSearchParams({ capture: `${world}/${asset}`, step, ...(clip ? { clip } : {}) });
    await page.goto(`${BASE}?${q}`);
    await page.locator('body[data-captured]').waitFor({ state: 'attached', timeout: 60_000 });
    const png = await page.locator('#capture').screenshot();
    await webp(png, out(world, asset, step));
  }
  for (const step of ['source', ...steps]) {
    const { size } = await stat(out(world, asset, step));
    console.log(out(world, asset, step), `${Math.round(size / 1024)} KB`);
    if (size > 300 * 1024) throw new Error(`${out(world, asset, step)} is over 300 KB`);
  }
}
await browser.close();
