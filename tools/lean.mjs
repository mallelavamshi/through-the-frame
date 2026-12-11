// How far a rigged character's back, neck and head lean forward, at rest and averaged through each clip
// (degrees; + = forward). An upright walk is a few degrees; the old library walk was 12°, 34° and 50° (eyes on the
// floor).   node tools/lean.mjs a.glb b.glb ...
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
export async function lean(file) {
  const doc = await io.read(file);
  for (const t of doc.getRoot().listTextures()) t.dispose();
  // shipped models are meshopt-compressed: write the (already decoded) data back out plain
  for (const e of doc.getRoot().listExtensionsUsed()) if (e.extensionName === 'EXT_meshopt_compression') e.dispose();
  const glb = await io.writeBinary(doc);
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const g = await new Promise((res, rej) => loader.parse(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '', res, rej));
  const bone = (n) => { let b = null; g.scene.traverse((o) => { if (!b && o.isBone && o.name.replace(/^mixamorig:?/, '') === n) b = o; }); return b; };
  const B = { hips: bone('Hips'), neck: bone('Neck'), head: bone('Head'), top: bone('Head_top') ?? bone('HeadTop_End'), spine2: bone('Spine2'), lul: bone('LeftUpLeg'), rul: bone('RightUpLeg') };
  const up = new THREE.Vector3(0, 1, 0), P = (o) => o.getWorldPosition(new THREE.Vector3());
  const measure = () => {
    g.scene.updateMatrixWorld(true);
    const fwd = new THREE.Vector3().crossVectors(P(B.lul).sub(P(B.rul)), up).normalize();
    const ang = (a, b) => { const v = P(b).sub(P(a)).normalize(); const deg = Math.acos(Math.min(1, v.dot(up))) * 180 / Math.PI; return Math.sign(v.dot(fwd) || 1) * deg; };
    return { back: ang(B.hips, B.neck), neck: ang(B.neck, B.head), head: ang(B.head, B.top ?? B.head) };
  };
  const out = { rest: measure() };
  const mixer = new THREE.AnimationMixer(g.scene);
  for (const clip of g.animations) {
    const a = mixer.clipAction(clip); a.play();
    const rows = [];
    for (let i = 0; i < 24; i++) { mixer.setTime((clip.duration * i) / 24); rows.push(measure()); }
    a.stop();
    const avg = (k) => rows.reduce((s, r) => s + r[k], 0) / rows.length;
    out[clip.name] = { back: avg('back'), neck: avg('neck'), head: avg('head') };
  }
  return out;
}
const f1 = (o) => Object.entries(o).map(([k, v]) => `${k}: back ${v.back.toFixed(0)}°, neck ${v.neck.toFixed(0)}°, head ${v.head.toFixed(0)}°`).join(' | ');
if (process.argv[1].endsWith('lean.mjs')) for (const f of process.argv.slice(2)) console.log(f.split(/[\\/]/).slice(-2).join('/'), '→', f1(await lean(f)));
