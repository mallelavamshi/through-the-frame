// Prepare one of the user's mocap clips for V2Fun motion capture (POST /videos/motion_detections).
// The API takes a URL, a prior result URI or base64; we send a small 720p H.264 re-encode as a data URL,
// so the raw phone file never leaves this machine.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export async function uploadUri(file, { maxSeconds = 30 } = {}) {
  const out = path.join(path.dirname(file), '..', 'raw', 'mocap-small', `${path.parse(file).name}.mp4`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  if (!fs.existsSync(out)) {
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, '-t', String(maxSeconds),
      '-vf', "scale='min(1280,iw)':-2", '-r', '30', '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
  }
  return `data:video/mp4;base64,${fs.readFileSync(out).toString('base64')}`;
}
