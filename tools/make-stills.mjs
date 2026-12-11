// The two "made with V2Fun" submission images, 1920×1080 JPEG:
//   05-v2fun-pipeline.jpg — one wayfarer's chain: concept image → 3D model → auto-rig → motion (public/behind stills)
//   06-v2fun-workspace.jpg — the V2Fun workspace making that character (raw/process screenshots)
import sharp from 'sharp';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const OUT = path.join(ROOT, 'submission');
const W = 1920, H = 1080, BG = { r: 24, g: 20, b: 17, alpha: 1 };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function text(lines) {
  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${lines.map((l) =>
    `<text x="${l.x}" y="${l.y}" font-family="Georgia, serif" font-size="${l.size}" ${l.italic ? 'font-style="italic"' : ''} fill="${l.color ?? '#f1e6cc'}" text-anchor="${l.anchor ?? 'middle'}">${esc(l.t)}</text>`).join('')}</svg>`;
  return Buffer.from(svg);
}

async function tile(file, w, h) {
  return sharp(file).resize(w, h, { fit: 'contain', background: { r: 240, g: 234, b: 222, alpha: 1 } }).toBuffer();
}

const steps = [['source', 'AI image'], ['model', 'AI 3D model'], ['rig', 'AI auto-rig'], ['motion', 'AI motion → animation']];
const T = 400, gap = 40, x0 = (W - (steps.length * T + (steps.length - 1) * gap)) / 2, y0 = 300;
const tiles = await Promise.all(steps.map(([s]) => tile(path.join(ROOT, 'public', 'behind', `vangogh-walker1-${s}.webp`), T, T)));
await sharp({ create: { width: W, height: H, channels: 4, background: BG } })
  .composite([
    ...tiles.map((input, i) => ({ input, left: Math.round(x0 + i * (T + gap)), top: y0 })),
    { input: text([
      { t: 'Every character and object, made with V2Fun', x: W / 2, y: 150, size: 64 },
      { t: 'One of Van Gogh’s late wayfarers, step by step', x: W / 2, y: 220, size: 34, italic: true, color: '#e8c170' },
      ...steps.map(([, label], i) => ({ t: label, x: x0 + i * (T + gap) + T / 2, y: y0 + T + 60, size: 32 })),
      ...steps.slice(1).map((_, i) => ({ t: '→', x: x0 + (i + 1) * (T + gap) - gap / 2, y: y0 + T / 2 + 14, size: 44, color: '#e8c170' })),
      { t: 'Through the Frame · mallelavamshi.github.io/through-the-frame', x: W / 2, y: 1010, size: 26, color: '#a99c86' },
    ]), left: 0, top: 0 },
  ])
  .jpeg({ quality: 92 })
  .toFile(path.join(OUT, '05-v2fun-pipeline.jpg'));

const shots = ['vangogh-walker1-1-image.png', 'vangogh-walker1-2-model.png'];
const SW = 780, SH = 760;
const shotTiles = await Promise.all(shots.map((f) => sharp(path.join(ROOT, 'raw', 'process', f)).resize(SW, SH, { fit: 'contain', background: BG }).toBuffer()));
await sharp({ create: { width: W, height: H, channels: 4, background: BG } })
  .composite([
    ...shotTiles.map((input, i) => ({ input, left: Math.round(W / 2 - SW - 30 + i * (SW + 60)), top: 200 })),
    { input: text([
      { t: 'Inside the V2Fun workspace', x: W / 2, y: 110, size: 60 },
      { t: 'Concept image in the painter’s style', x: W / 2 - SW / 2 - 30, y: 1010, size: 30, italic: true, color: '#e8c170' },
      { t: '→ textured 3D model', x: W / 2 + SW / 2 + 30, y: 1010, size: 30, italic: true, color: '#e8c170' },
    ]), left: 0, top: 0 },
  ])
  .jpeg({ quality: 92 })
  .toFile(path.join(OUT, '06-v2fun-workspace.jpg'));
console.log('wrote submission/05-v2fun-pipeline.jpg and 06-v2fun-workspace.jpg');
