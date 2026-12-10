#!/usr/bin/env node
// Every sound in the experience, generated once with ElevenLabs sound effects → public/audio/<name>.mp3.
// Existing files are never regenerated (delete one to redo it). Costs 40 ElevenLabs credits per second.
//
//   node tools/sounds.mjs            generate what is missing
//   node tools/sounds.mjs --list     print the list and total seconds
import fs from 'node:fs';
import path from 'node:path';

/** name → prompt, seconds, loop (seamless) */
export const SOUNDS = {
  // museum and gallery
  plaza: { loop: true, s: 20, text: 'Outdoor plaza in front of a grand museum at golden hour: gentle breeze, distant city hum, a few birds, a fountain trickling softly, faint footsteps on stone' },
  doors: { s: 3.5, text: 'Heavy old wooden double doors of a grand museum slowly creaking open, deep echo in a stone hall' },
  gallery: { loop: true, s: 20, text: 'Quiet room tone of a large museum gallery: soft air, faint distant footsteps and hushed murmurs echoing softly' },
  gallery_steps: { loop: true, s: 4, text: 'Footsteps of one person walking at a calm pace on a polished wooden museum floor, light shoes, slight echo' },
  // the jump
  warp_in: { s: 3.5, text: 'Magical rising whoosh rushing through a swirling tunnel of shimmering paint and light, building to a bright shimmering burst' },
  warp_out: { s: 3, text: 'Magical whoosh pulling backwards out of a swirling tunnel of paint and light, settling into a soft shimmer' },
  land: { s: 1.5, text: 'A person landing hard on the ground after a high jump: a deep heavy thud and a puff of dust' },
  // Van Gogh: Road with Cypress and Star
  vg_night: { loop: true, s: 20, text: 'Warm summer night in the French countryside: crickets chirping, gentle wind rustling through tall wheat, a very distant owl' },
  vg_steps: { loop: true, s: 4, text: 'Footsteps of one person walking at a steady pace on a dry dirt country road with small gravel, close' },
  vg_horse: { s: 6, text: 'A calm horse softly snorting and slowly clopping its hooves on a dirt road while a wooden cart wheel creaks, a little distant' },
  // Hokusai: Under the Wave off Kanagawa
  hk_sea: { loop: true, s: 20, text: 'Stormy open ocean: huge waves rolling and crashing, roaring wind, hissing sea spray, deep rumble' },
  hk_boat: { loop: true, s: 10, text: 'Long wooden rowing boat creaking on rough water, oars splashing rhythmically, water slapping the hull' },
  hk_crash: { s: 5, text: 'A gigantic ocean wave curling over and crashing down with a thunderous roar and hissing foam' },
  hk_steps: { loop: true, s: 4, text: 'Bare feet walking on a wet wooden boat deck, soft wet slaps' },
  // Seurat: A Sunday on La Grande Jatte
  se_park: { loop: true, s: 25, text: 'Sunny Sunday afternoon in a riverside park in 1880s Paris: many people murmuring and chatting softly in French in the distance, children laughing far away, gentle wind in the trees, birdsong, water lapping' },
  se_steps: { loop: true, s: 4, text: 'Footsteps of one person walking at a calm pace on soft summer grass' },
  se_horn: { s: 6, text: 'A hunting horn playing a short, gentle, cheerful melody outdoors in a park, a little distant' },
};

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const OUT = path.join(ROOT, 'public', 'audio');

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));
if (isMain) {
  const total = Object.values(SOUNDS).reduce((n, s) => n + s.s, 0);
  if (process.argv.includes('--list')) {
    for (const [k, v] of Object.entries(SOUNDS)) console.log(k.padEnd(14), String(v.s).padStart(4), 's', v.loop ? 'loop' : '');
    console.log(`total ${total} s ≈ ${total * 40} credits`);
    process.exit(0);
  }
  const key = fs.readFileSync(path.join(ROOT, '.env'), 'utf8').match(/^ELEVENLABS_API_KEY=(.*)$/m)?.[1].trim();
  if (!key) throw new Error('ELEVENLABS_API_KEY missing from .env');
  fs.mkdirSync(OUT, { recursive: true });
  const todo = Object.entries(SOUNDS).filter(([k]) => !fs.existsSync(path.join(OUT, `${k}.mp3`)));
  console.log(`${todo.length} to generate (${todo.reduce((n, [, s]) => n + s.s, 0)} s)`);
  let failed = 0;
  // a few at a time: the API rate-limits concurrent generations
  for (let i = 0; i < todo.length; i += 3) {
    await Promise.all(todo.slice(i, i + 3).map(async ([name, s]) => {
      for (let attempt = 0; attempt < 4; attempt++) {
        const res = await fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', {
          method: 'POST',
          headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: s.text, duration_seconds: s.s, prompt_influence: 0.45, loop: !!s.loop }),
        });
        if (res.ok) {
          const buf = Buffer.from(await res.arrayBuffer());
          fs.writeFileSync(path.join(OUT, `${name}.mp3`), buf);
          console.log(`${name}: ${(buf.length / 1024).toFixed(0)} KB`);
          return;
        }
        const body = (await res.text()).slice(0, 300);
        if (res.status === 429 || res.status >= 500) { await new Promise((r) => setTimeout(r, 4000 * (attempt + 1))); continue; }
        console.error(`${name}: ${res.status} ${body}`);
        failed++;
        return;
      }
      console.error(`${name}: gave up after retries`);
      failed++;
    }));
  }
  if (failed) process.exitCode = 1;
}
