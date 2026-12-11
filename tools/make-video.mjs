// Builds the demo's soundtrack offline from submission/demo-sound.json (every bed, footstep run and one-shot the app
// played, with its time) using the same files and gains as the app (src/core/Sound.ts), and muxes it under
// submission/video-silent.mp4 → submission/through-the-frame-demo.mp4.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const OUT = path.join(ROOT, 'submission');
const AUDIO = path.join(ROOT, 'public', 'audio');

/** The app's gain table and master level, read from the source so the two never drift apart. */
export function readLevels(src) {
  const body = src.match(/LEVELS[^=]*=\s*\{([\s\S]*?)\};/)[1];
  const levels = Object.fromEntries([...body.matchAll(/(\w+):\s*([\d.]+)/g)].map(([, k, v]) => [k, Number(v)]));
  const master = Number(src.match(/const MASTER = ([\d.]+)/)[1]);
  return { levels, master };
}

/**
 * Turn the event log into timed voices: { file, start, len, gain, loop, fadeIn, fadeOut, pan }.
 * A place's beds run until the next place plus a 1.5 s crossfade tail; footsteps run from on to off.
 */
/**
 * The ffmpeg filter chains for the voices (input k+1 is voice k; input 0 is the video): each voice trimmed,
 * faded, panned, set to level and delayed to its start, then all mixed, mastered and loudness-normalised.
 * Timestamps are rebuilt after the mix: when an early voice ends, amix's output timestamps jump, and the
 * look-ahead stages after it (limiter, loudnorm) then output silence for the rest of the film.
 */
export function filterGraph(vs, duration, master) {
  const chains = vs.map((v, i) => {
    const k = i + 1;
    const f = ['aformat=sample_rates=48000:channel_layouts=stereo'];
    if (v.len !== null) f.push(`atrim=0:${v.len.toFixed(3)}`, 'asetpts=PTS-STARTPTS');
    if (v.fadeIn) f.push(`afade=t=in:st=0:d=${v.fadeIn}`);
    if (v.fadeOut && v.len !== null) f.push(`afade=t=out:st=${Math.max(0, v.len - v.fadeOut).toFixed(3)}:d=${v.fadeOut}`);
    if (v.pan) f.push(`pan=stereo|c0=${Math.min(1, 1 - v.pan).toFixed(3)}*c0|c1=${Math.min(1, 1 + v.pan).toFixed(3)}*c1`);
    f.push(`volume=${v.gain.toFixed(4)}`, `adelay=${Math.round(v.start * 1000)}:all=1`);
    return `[${k}:a]${f.join(',')}[a${k}]`;
  });
  const mix = vs.map((_, i) => `[a${i + 1}]`).join('');
  chains.push(`${mix}amix=inputs=${vs.length}:normalize=0:dropout_transition=0,asetpts=N/SR/TB,volume=${master},atrim=0:${duration.toFixed(3)},afade=t=in:st=0:d=0.6,afade=t=out:st=${(duration - 1.5).toFixed(3)}:d=1.5,alimiter=limit=0.95,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[aout]`);
  return chains;
}

/** Mean volume (dB) of each 4 s window, every 10 s; a window near −91 dB is digital silence. */
function windows(file, duration) {
  const out = [];
  for (let t = 2; t + 4 < duration - 2; t += 10) {
    const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-ss', String(t), '-t', '4', '-i', file, '-vn', '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
    const m = /mean_volume: (-?[\d.]+) dB/.exec(r.stderr);
    out.push([t, m ? Number(m[1]) : -91]);
  }
  return out;
}

export function voices(events, duration, levels) {
  const out = [];
  // a place reported twice in a row (the audio unlock re-reports it) is still one place
  const places = events.filter((e) => e.type === 'place').filter((e, i, all) => i === 0 || all[i - 1].place !== e.place);
  places.forEach((p, i) => {
    const end = i + 1 < places.length ? places[i + 1].t : duration;
    const len = Math.min(duration - p.t, end - p.t + 1.5);
    for (const [name, g] of p.beds) out.push({ name, start: p.t, len, gain: (levels[name] ?? 1) * g, loop: true, fadeIn: 1.5, fadeOut: 1.5, pan: 0 });
  });
  let on = null;
  for (const e of events.filter((x) => x.type === 'walk' || x.type === 'place')) {
    if (e.type === 'walk' && e.on) on = e;
    else if (on && (e.type === 'place' || !e.on)) {
      out.push({ name: on.name, start: on.t, len: Math.max(0.2, e.t - on.t), gain: levels[on.name] ?? 1, loop: true, fadeIn: 0.1, fadeOut: 0.15, pan: 0 });
      on = null;
    }
  }
  if (on) out.push({ name: on.name, start: on.t, len: duration - on.t, gain: levels[on.name] ?? 1, loop: true, fadeIn: 0.1, fadeOut: 0.15, pan: 0 });
  for (const e of events.filter((x) => x.type === 'shot')) {
    out.push({ name: e.name, start: e.t, len: null, gain: (levels[e.name] ?? 1) * e.gain, loop: false, fadeIn: 0, fadeOut: 0, pan: e.pan });
  }
  return out.filter((v) => v.start < duration);
}

function main() {
  const video = path.join(OUT, 'video-silent.mp4');
  const events = JSON.parse(fs.readFileSync(path.join(OUT, 'demo-sound.json'), 'utf8'));
  const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video], { encoding: 'utf8' });
  const duration = Number(probe.stdout.trim());
  const { levels, master } = readLevels(fs.readFileSync(path.join(ROOT, 'src', 'core', 'Sound.ts'), 'utf8'));
  const vs = voices(events, duration, levels);

  const args = ['-y', '-loglevel', 'error', '-i', video];
  vs.forEach((v) => {
    if (v.loop) args.push('-stream_loop', '-1');
    args.push('-i', path.join(AUDIO, `${v.name}.mp3`));
  });
  const chains = filterGraph(vs, duration, master);
  const script = path.join(OUT, 'mix.txt');
  fs.writeFileSync(script, chains.join(';\n'));
  args.push('-/filter_complex', script, '-map', '0:v', '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', path.join(OUT, 'through-the-frame-demo.mp4'));
  const r = spawnSync('ffmpeg', args, { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`ffmpeg exited ${r.status}`);
  const silent = windows(path.join(OUT, 'through-the-frame-demo.mp4'), duration).filter(([, db]) => db < -60);
  if (silent.length) throw new Error(`silent stretches in the mix at ${silent.map(([t]) => t + ' s').join(', ')}`);
  console.log(`${vs.length} voices → submission/through-the-frame-demo.mp4 (${duration.toFixed(1)} s), audible throughout`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) main();
