// Records the demo video: steps ?demo=1 one 1/30 s frame at a time on the real GPU at 1920×1080 and pipes each
// frame into ffmpeg (no frames on disk). Writes submission/video-silent.mp4 and submission/demo-sound.json (the
// sound events, for tools/make-video.mjs). The vite dev server must be running.
//   node tools/record-demo.mjs              the whole video
//   node tools/record-demo.mjs --preview    steps every frame but keeps one still per second in submission/preview/
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const OUT = path.join(ROOT, 'submission');
const base = process.env.BASE_URL ?? 'http://localhost:5173/through-the-frame/';
const preview = process.argv.includes('--preview');
fs.mkdirSync(OUT, { recursive: true });
if (preview) fs.mkdirSync(path.join(OUT, 'preview'), { recursive: true });

const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.error('page error:', e.message));
await page.goto(base + '?demo=1&fx=full');
await page.waitForSelector('body[data-app-ready]', { state: 'attached', timeout: 60_000 });
await page.waitForFunction(() => window.__ttf?.demo, null, { timeout: 60_000 });
console.log('warming every world…');
await page.evaluate(() => window.__ttf.demo.ready());
const frames = await page.evaluate(() => window.__ttf.demo.frames);
const fps = await page.evaluate(() => window.__ttf.demo.fps);
console.log(`${frames} frames at ${fps} fps (${(frames / fps).toFixed(1)} s)`);

let ff = null;
if (!preview) {
  ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-vf', `fade=t=in:st=0:d=0.6,fade=t=out:st=${(frames / fps - 1.5).toFixed(2)}:d=1.5`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(OUT, 'video-silent.mp4')],
    { stdio: ['pipe', 'inherit', 'inherit'] });
}
const write = (buf) => new Promise((res) => (ff.stdin.write(buf) ? res() : ff.stdin.once('drain', res)));

const t0 = Date.now();
for (let i = 0; i < frames; i++) {
  await page.evaluate((n) => window.__ttf.demo.frame(n), i);
  if (preview) {
    if (i % fps === 0) await page.screenshot({ path: path.join(OUT, 'preview', `${String(i / fps).padStart(3, '0')}.jpg`), type: 'jpeg', quality: 70 });
  } else {
    await write(await page.screenshot({ type: 'jpeg', quality: 94 }));
  }
  if (i % (fps * 10) === 0) {
    const state = await page.evaluate(() => window.__ttf.state());
    console.log(`${(i / fps).toFixed(0).padStart(3)} s  ${state.padEnd(8)}  ${((Date.now() - t0) / 1000).toFixed(0)} s elapsed`);
  }
}
fs.writeFileSync(path.join(OUT, 'demo-sound.json'), JSON.stringify(await page.evaluate(() => window.__ttf.demo.soundLog()), null, 1));
await browser.close();
if (ff) {
  ff.stdin.end();
  await new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exited ${c}`)))));
  console.log('wrote submission/video-silent.mp4');
}
console.log('wrote submission/demo-sound.json');
