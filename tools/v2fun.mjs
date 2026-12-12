#!/usr/bin/env node
// V2Fun API client + asset pipeline.
// Every completed task is cached in raw/v2fun-tasks.json, so re-running never re-spends credits.
//
//   node tools/v2fun.mjs balance
//   node tools/v2fun.mjs run vangogh.walker1 seurat.dog ...   (or "all", or a world name)
//   node tools/v2fun.mjs call POST motions/retrievals '{"text_prompt":"walk"}'
import fs from 'node:fs';
import path from 'node:path';
import { ASSETS, MOTIONS } from './assets.mjs';

const BASE = 'https://api.v2fun.ai/api/v1';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const CACHE_FILE = path.join(ROOT, 'raw', 'v2fun-tasks.json');
const LOG_FILE = path.join(ROOT, 'raw', 'v2fun-log.txt');

function env() {
  const out = {};
  for (const line of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return out;
}
const KEY = env().V2FUN_API_KEY;
if (!KEY) throw new Error('V2FUN_API_KEY missing from .env');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export function log(...a) {
  const line = `[${new Date().toISOString().slice(11, 19)}] ${a.join(' ')}`;
  console.log(line);
  fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
  fs.appendFileSync(LOG_FILE, line + '\n');
}

// The API rate-limits (HTTP 429): pace every request through one gate.
let nextSlot = 0;
async function gate() {
  const now = Date.now();
  const at = Math.max(now, nextSlot);
  nextSlot = at + 1300;
  await sleep(at - now);
}

export async function call(method, p, body) {
  for (let attempt = 0; ; attempt++) {
    await gate();
    let res;
    try {
      res = await fetch(`${BASE}/${p}`, {
        method,
        headers: { Authorization: `Bearer ${KEY}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (e) {
      if (attempt < 8) { await sleep(3000 * (attempt + 1)); continue; }
      throw e;
    }
    const text = await res.text();
    if ((res.status === 429 || res.status >= 500) && attempt < 20) {
      if (attempt % 4 === 3) log(`  ${method} ${p} → ${res.status}, retrying`);
      await sleep(Math.min(30_000, 4000 * (attempt + 1)));
      continue;
    }
    let json;
    try { json = JSON.parse(text); } catch { json = { raw: text }; }
    if (!res.ok) throw new Error(`${method} ${p} → ${res.status}: ${text.slice(0, 800)}`);
    return json;
  }
}

/** Poll an existing task to completion. */
export async function poll(p, t, label = p) {
  const t0 = Date.now();
  while (t.status === 'QUEUED' || t.status === 'PROCESSING' || t.status === 'PENDING') {
    if (Date.now() - t0 > 30 * 60_000) throw new Error(`${label}: timed out (${t.task_uuid})`);
    await sleep(8000);
    t = await call('GET', `${p}/${t.task_uuid}`);
  }
  if (t.status !== 'COMPLETED') throw new Error(`${label}: ${t.status} ${t.error_code ?? ''} ${t.error ?? ''}`);
  t._seconds = Math.round((Date.now() - t0) / 1000);
  log(`${label}: COMPLETED in ${t._seconds}s → ${JSON.stringify(t.result)}`);
  return t;
}

const readCache = () => (fs.existsSync(CACHE_FILE) ? JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')) : {});
function writeCache(key, value) {
  const c = readCache();
  c[key] = value;
  fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
  fs.writeFileSync(CACHE_FILE, JSON.stringify(c, null, 1));
}
/**
 * A cached task: created once per key, ever. The task id is recorded the moment it is created,
 * so an interrupted run resumes polling the same task instead of paying for a new one.
 */
export async function step(key, p, body) {
  const known = readCache()[key];
  if (known?.status === 'COMPLETED') return known;
  let t = known?.task_uuid && known.status !== 'FAILED' ? known : null;
  if (t) log(`${key}: resuming ${t.task_uuid}`);
  else {
    t = await call('POST', p, { ...body, options: { block: false } });
    log(`${key}: ${t.status} ${t.task_uuid}`);
    writeCache(key, { status: 'PENDING', task_uuid: t.task_uuid, _path: p });
  }
  try {
    t = await poll(p, t, key);
  } catch (e) {
    // a failed task is never resumed: the next run creates a fresh one
    if (/FAILED/.test(e.message)) writeCache(key, { status: 'FAILED', task_uuid: t.task_uuid, _path: p, error: e.message });
    throw e;
  }
  writeCache(key, t);
  return t;
}

export const first = (r) => (Array.isArray(r) ? r[0] : r);

/** Every {asset_path, download_url} pair anywhere in a task response. */
export function downloadsOf(t) {
  const out = [];
  (function walk(o) {
    if (!o || typeof o !== 'object') return;
    if (typeof o.download_url === 'string') out.push(o);
    for (const v of Object.values(o)) walk(v);
  })(t);
  return out;
}

/** Download a task's output. Re-downloads only when a different task produced `dest` (marker file). */
export async function download(t, assetPath, dest) {
  const marker = `${dest}.task`;
  if (fs.existsSync(dest)) {
    const by = fs.existsSync(marker) ? fs.readFileSync(marker, 'utf8') : null;
    if (by === null) fs.writeFileSync(marker, t.task_uuid);
    if (by === null || by === t.task_uuid) return dest;
  }
  let d = downloadsOf(t).find((x) => x.asset_path === assetPath);
  if (!d) {
    // presigned links may have expired or be absent: refresh the task
    const fresh = await call('GET', `${t._path}/${t.task_uuid}`);
    d = downloadsOf(fresh).find((x) => x.asset_path === assetPath) ?? downloadsOf(fresh)[0];
  }
  if (!d) throw new Error(`no download for ${assetPath} in task ${t.task_uuid}`);
  let res = await fetch(d.download_url);
  if (res.status === 403) {
    // a cached presigned link that has expired: ask for the task again, which signs fresh ones
    const fresh = await call('GET', `${t._path}/${t.task_uuid}`);
    const f = downloadsOf(fresh).find((x) => x.asset_path === assetPath) ?? downloadsOf(fresh)[0];
    if (f) res = await fetch(f.download_url);
  }
  if (!res.ok) throw new Error(`download ${assetPath} → ${res.status}`);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
  fs.writeFileSync(marker, t.task_uuid);
  log(`  saved ${path.relative(ROOT, dest)} (${(fs.statSync(dest).size / 1e6).toFixed(1)} MB)`);
  return dest;
}

async function cachedStep(key, p, body) {
  const t = await step(key, p, body);
  t._path = p;
  return t;
}

/** image → textured mesh (→ rig → motions) for one asset. */
export async function runAsset(a) {
  // bumping an asset's `v` regenerates it under new cache keys (old results stay cached)
  const id = a.v ? `${a.world}.${a.name}#v${a.v}` : `${a.world}.${a.name}`;
  const img = await cachedStep(`${id}:image`, 'images/generations', {
    prompt: a.image, model: 'gpt-image-2.6-sunburst', size: a.character ? '864x1152' : '1024x1024',
  });
  const imgUri = first(img.result);
  await download(img, imgUri, path.join(ROOT, 'raw', 'api', `${a.world}-${a.name}-image${path.extname(imgUri) || '.png'}`));

  const mesh = await cachedStep(`${id}:mesh`, '3d_models/meshes', {
    input_image: imgUri, model: 'pro', with_texture: true,
  });
  const meshUri = first(mesh.result);
  const meshFile = path.join(ROOT, 'raw', a.world, a.character ? `${a.name}.static.glb` : `${a.name}.glb`);
  await download(mesh, meshUri, meshFile);
  if (!a.character) return { id, mesh: meshFile };

  const { jointsFor } = await import('./joints.mjs');
  const rig = await cachedStep(`${id}:rig`, 'motions/riggings', {
    input_model: meshUri, joints: await jointsFor(meshFile),
  });
  const rigUri = first(rig.result);
  await download(rig, rigUri, path.join(ROOT, 'raw', a.world, `${a.name}.rigged.glb`));

  const clips = {};
  for (const m of a.motions) {
    const { uri: motion, source } = await motionFor(m, !!a.mocap);
    const key = source === 'library' ? `${id}:anim:${m}` : `${id}:anim:${m}:${source}`;
    const anim = await cachedStep(key, 'motions/animations', { input_model: rigUri, input_motion: motion, fps: 30 });
    const animUri = first(anim.result);
    clips[m] = await download(anim, animUri, path.join(ROOT, 'raw', a.world, `${a.name}@${m}.glb`));
  }
  return { id, clips };
}

/** A BVH asset for a motion name: the user's own clip (mocap/) if present, else the V2Fun library. */
export async function motionFor(name, useMocap = false) {
  const spec = MOTIONS[name];
  const dir = path.join(ROOT, 'mocap');
  const clip = useMocap && spec.clip && fs.existsSync(dir)
    ? fs.readdirSync(dir).find((f) => f.startsWith(spec.clip) && /\.(mp4|mov|webm)$/i.test(f)) ?? null
    : null;
  if (clip) {
    const { uploadUri } = await import('./upload.mjs');
    const t = await cachedStep(`mocap:${name}`, 'videos/motion_detections', {
      input_video: await uploadUri(path.join(ROOT, 'mocap', clip)),
      start_time_seconds: spec.start ?? 0, duration_seconds: spec.duration ?? 8,
    });
    return { uri: first(t.result), source: `mocap-${clip}` };
  }
  // a motion picked by hand from the library: its own cache key, so models already animated with an earlier pick redo it
  if (spec.asset) return { uri: spec.asset, source: `library-${path.basename(spec.asset, '.bvh')}` };
  const r = await cachedStep(`library:${name}`, 'motions/retrievals', { text_prompt: spec.search });
  const pick = spec.pick ?? 0;
  return { uri: r.result[pick], source: 'library' };
}

async function pool(items, n, fn) {
  const results = [];
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) {
      const item = items[i++];
      try { results.push(await fn(item)); } catch (e) { log(`FAILED ${item.world}.${item.name}: ${e.message}`); results.push({ id: `${item.world}.${item.name}`, error: e.message }); }
    }
  }));
  return results;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));
if (isMain) {
  const [cmd, ...args] = process.argv.slice(2);
  if (cmd === 'balance') {
    console.log(await call('GET', 'balance'));
  } else if (cmd === 'call') {
    console.log(JSON.stringify(await call(args[0], args[1], args[2] ? JSON.parse(args[2]) : undefined), null, 1));
  } else if (cmd === 'run') {
    const want = (a) => args.includes('all') || args.includes(a.world) || args.includes(`${a.world}.${a.name}`);
    const list = ASSETS.filter(want);
    const before = (await call('GET', 'balance')).balance;
    log(`run: ${list.map((a) => `${a.world}.${a.name}`).join(', ')} | balance ${before}`);
    const out = await pool(list, Number(process.env.V2FUN_CONCURRENCY ?? 4), runAsset);
    const after = (await call('GET', 'balance')).balance;
    log(`done: ${out.filter((o) => !o.error).length}/${out.length} ok | balance ${before} → ${after} (spent ${before - after})`);
    if (out.some((o) => o.error)) process.exitCode = 1;
  } else {
    console.log('usage: v2fun.mjs balance | run <ids|world|all> | call METHOD path [json]');
  }
}
