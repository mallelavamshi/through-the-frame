#!/usr/bin/env node
// raw/<world>/*.glb (V2Fun downloads) → web-ready public/models/<world>/<asset>.glb + manifest.json
//
//   props:      raw/<world>/<asset>.glb
//   characters: raw/<world>/<asset>.rigged.glb + raw/<world>/<asset>@<motion>.glb (one V2Fun animation each)
//               → one GLB holding the rigged mesh and every motion as a clip named <motion>
//
// Usage: node tools/optimize-models.mjs <rawDir> <outDir> [world.asset ...]
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, textureCompress, prune, dedup, meshopt, resample } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';

const [rawDir = 'raw', outDir = 'public/models', ...only] = process.argv.slice(2);
const WORLDS = ['gallery', 'vangogh', 'hokusai', 'seurat', 'museum', 'avatar'];
/** Triangle budgets: characters are seen close, big props fill the frame. */
const TRIS = { character: 30_000, prop: 40_000 };
const TEX = { character: 1024, prop: 1024 };
const BIG_PROPS = new Set(['inn', 'boat', 'cypress', 'tree1', 'tree2']);
/** Seurat's crowd: about 30 on screen at once, mostly seen from metres away. */
const CROWD = new Set(['reclining_man', 'seated_lady', 'nurse', 'old_lady', 'soldier', 'horn_player', 'mother', 'reader']);

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'meshopt.decoder': MeshoptDecoder,
  'meshopt.encoder': MeshoptEncoder,
});

function triangles(doc) {
  let n = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    n += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
  }
  return Math.round(n);
}

/** Copy the first animation of `src` into `dst` as clip `name`, matching target nodes by name. */
export function copyClip(dst, src, name) {
  const anim = src.getRoot().listAnimations()[0];
  if (!anim) throw new Error(`no animation to copy for ${name}`);
  const byName = new Map(dst.getRoot().listNodes().map((n) => [n.getName(), n]));
  const out = dst.createAnimation(name);
  const buffer = dst.getRoot().listBuffers()[0];
  let copied = 0;
  for (const ch of anim.listChannels()) {
    const target = byName.get(ch.getTargetNode()?.getName());
    if (!target) continue;
    const s = ch.getSampler();
    const input = dst.createAccessor().setType(s.getInput().getType()).setArray(s.getInput().getArray().slice()).setBuffer(buffer);
    const output = dst.createAccessor().setType(s.getOutput().getType()).setArray(s.getOutput().getArray().slice()).setBuffer(buffer);
    const sampler = dst.createAnimationSampler().setInput(input).setOutput(output).setInterpolation(s.getInterpolation());
    out.addSampler(sampler).addChannel(dst.createAnimationChannel().setTargetNode(target).setTargetPath(ch.getTargetPath()).setSampler(sampler));
    copied++;
  }
  if (!copied) throw new Error(`clip ${name}: no channel targets matched the rig`);
  return out;
}

/** Keep the character in place: hold the hips' horizontal position at its first frame (code moves the root). */
export function inPlace(anim) {
  for (const ch of anim.listChannels()) {
    if (ch.getTargetPath() !== 'translation' || !/hips/i.test(ch.getTargetNode()?.getName() ?? '')) continue;
    const out = ch.getSampler().getOutput();
    const a = out.getArray();
    const x0 = a[0], z0 = a[2];
    for (let i = 0; i < a.length; i += 3) { a[i] = x0; a[i + 2] = z0; }
    out.setArray(a);
  }
}

async function shrink(doc, kind, name) {
  const before = triangles(doc);
  const budget = CROWD.has(name) ? 12_000 : kind === 'prop' && BIG_PROPS.has(name) ? TRIS.prop * 1.5 : TRIS[kind];
  const ratio = Math.min(1, budget / Math.max(1, before));
  await doc.transform(
    weld(),
    ...(ratio < 1 ? [simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.01 })] : []),
    resample(),
    prune(),
    dedup(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: CROWD.has(name) ? [512, 512] : [TEX[kind] * (BIG_PROPS.has(name) ? 2 : 1), TEX[kind] * (BIG_PROPS.has(name) ? 2 : 1)], quality: 82 }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  return { before, after: triangles(doc) };
}

const manifestFile = path.join(outDir, 'manifest.json');
const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : {};

for (const world of WORLDS) {
  const dir = path.join(rawDir, world);
  if (!fs.existsSync(dir)) continue;
  const files = fs.readdirSync(dir);
  const props = files.filter((f) => /^[a-z0-9_]+\.glb$/.test(f)).map((f) => f.slice(0, -4));
  const chars = files.filter((f) => f.endsWith('.rigged.glb')).map((f) => f.slice(0, -'.rigged.glb'.length));
  for (const [name, kind] of [...props.map((n) => [n, 'prop']), ...chars.map((n) => [n, 'character'])]) {
    if (only.length && !only.includes(`${world}.${name}`) && !only.includes(world)) continue;
    const t0 = Date.now();
    const doc = await io.read(path.join(dir, kind === 'prop' ? `${name}.glb` : `${name}.rigged.glb`));
    const animations = [];
    if (kind === 'character') {
      for (const a of doc.getRoot().listAnimations()) a.dispose(); // the rig's preview pose
      const motions = files.filter((f) => f.startsWith(`${name}@`) && f.endsWith('.glb')).map((f) => f.slice(name.length + 1, -4));
      for (const m of motions) {
        inPlace(copyClip(doc, await io.read(path.join(dir, `${name}@${m}.glb`)), m));
        animations.push(m);
      }
    } else {
      for (const a of doc.getRoot().listAnimations()) a.dispose();
    }
    const { before, after } = await shrink(doc, kind, name);
    const outFile = path.join(outDir, world, `${name}.glb`);
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    await io.write(outFile, doc);
    const bytes = fs.statSync(outFile).size;
    (manifest[world] ??= {})[name] = { url: `models/${world}/${name}.glb`, bytes, animations };
    console.log(`${world}.${name}: ${kind}, ${before} → ${after} tris, ${(bytes / 1e6).toFixed(2)} MB, clips [${animations.join(', ')}] (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  }
}

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + '\n');
const total = Object.values(manifest).flatMap((w) => Object.values(w)).reduce((a, e) => a + e.bytes, 0);
console.log(`manifest: ${Object.values(manifest).reduce((a, w) => a + Object.keys(w).length, 0)} assets, ${(total / 1e6).toFixed(1)} MB total`);
