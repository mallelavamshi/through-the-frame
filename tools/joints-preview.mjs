// Debug view: front (XY) and side (ZY) vertex projections with the estimated joints, as a PNG.
import sharp from 'sharp';
import { worldPositions, normalise, estimateJoints } from './joints.mjs';
const [file, out, jointsJson] = process.argv.slice(2);
const p = normalise(await worldPositions(file));
const J = jointsJson ? JSON.parse(jointsJson) : estimateJoints(p);
const S = 400, W = S * 2, img = Buffer.alloc(W * S * 3, 255);
const put = (px, py, r, g, b) => { if (px < 0 || py < 0 || px >= W || py >= S) return; const i = (py * W + px) * 3; img[i] = r; img[i + 1] = g; img[i + 2] = b; };
const toPx = (a, y, off) => [Math.round(off + (a + 1) * S / 2), Math.round((1 - y) * S / 2)];
for (let i = 0; i < p.length; i += 3 * 7) { const [x1, y1] = toPx(p[i], p[i + 1], 0); put(x1, y1, 150, 150, 150); const [x2, y2] = toPx(p[i + 2], p[i + 1], S); put(x2, y2, 150, 150, 150); }
for (const [k, v] of Object.entries(J)) {
  const col = k.endsWith('L') ? [220, 30, 30] : k.endsWith('R') ? [30, 30, 220] : [20, 160, 20];
  for (const [a, off] of [[v[0], 0], [v[2], S]]) { const [cx, cy] = toPx(a, v[1], off); for (let dx = -4; dx <= 4; dx++) for (let dy = -4; dy <= 4; dy++) if (dx * dx + dy * dy <= 16) put(cx + dx, cy + dy, ...col); }
}
await sharp(img, { raw: { width: W, height: S, channels: 3 } }).png().toFile(out);
console.log('wrote', out);
