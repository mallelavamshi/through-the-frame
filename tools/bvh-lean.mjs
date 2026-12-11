// Posture of a library motion, straight from its BVH, relative to the file's own upright rest pose:
//   back = how far the torso (pelvis → neck) tips forward, gaze = how far below level the head looks (degrees,
//   averaged over the clip), turn = change of heading start to end, travel = ground covered / body height.
// Used to pick an upright walk before spending credits on animating it.   node tools/bvh-lean.mjs a.bvh b.bvh ...
import fs from 'node:fs';
import * as THREE from 'three';
import { BVHLoader } from 'three/examples/jsm/loaders/BVHLoader.js';

export function bvhLean(text) {
  const { skeleton, clip } = new BVHLoader().parse(text);
  const root = skeleton.bones[0];
  const bone = (n) => skeleton.bones.find((b) => b.name === n);
  const B = { pelvis: root, neck: bone('neck'), head: bone('head'), lhip: bone('left_hip'), rhip: bone('right_hip') };
  const holder = new THREE.Group(); holder.add(root);
  const up = new THREE.Vector3(0, 1, 0), P = (o) => o.getWorldPosition(new THREE.Vector3());
  const Q = (o) => o.getWorldQuaternion(new THREE.Quaternion());
  holder.updateMatrixWorld(true);
  const rest = { torso: P(B.neck).sub(P(B.pelvis)).normalize(), head: Q(B.head), fwd: new THREE.Vector3().crossVectors(P(B.lhip).sub(P(B.rhip)), up).normalize() };
  const mixer = new THREE.AnimationMixer(holder); // the clip's tracks are named after the joints
  mixer.clipAction(clip).play();
  const rows = [];
  const n = 40;
  for (let i = 0; i <= n; i++) {
    mixer.setTime((clip.duration * i) / n);
    holder.updateMatrixWorld(true);
    const fwd = new THREE.Vector3().crossVectors(P(B.lhip).sub(P(B.rhip)), up).normalize();
    // torso: the rest-pose torso direction is "upright"; measure the tilt toward the current forward
    const torso = P(B.neck).sub(P(B.pelvis)).normalize();
    const restTilt = Math.atan2(rest.torso.dot(rest.fwd), rest.torso.y);
    const back = (Math.atan2(torso.dot(fwd), torso.y) - restTilt) * 180 / Math.PI;
    // gaze: where the rest pose's forward ends up after the head's rotation since rest
    const look = rest.fwd.clone().applyQuaternion(Q(B.head).multiply(rest.head.clone().invert()));
    const gaze = Math.asin(Math.max(-1, Math.min(1, -look.y))) * 180 / Math.PI;
    rows.push({ back, gaze, fwd, at: P(B.pelvis) });
  }
  const avg = (k) => rows.reduce((s, r) => s + r[k], 0) / rows.length;
  const turn = rows[0].fwd.angleTo(rows[rows.length - 1].fwd) * 180 / Math.PI;
  const travel = rows[rows.length - 1].at.clone().sub(rows[0].at); travel.y = 0;
  const height = P(B.head).y - P(B.pelvis).y;
  return { back: avg('back'), gaze: avg('gaze'), turn, travel: travel.length() / Math.max(1e-6, rows[0].at.y), seconds: clip.duration, height };
}

if (process.argv[1]?.endsWith('bvh-lean.mjs')) {
  const rows = process.argv.slice(2).map((f) => ({ f: f.split(/[\\/]/).pop(), ...bvhLean(fs.readFileSync(f, 'utf8')) }));
  rows.sort((a, b) => (Math.abs(a.gaze) + Math.abs(a.back)) - (Math.abs(b.gaze) + Math.abs(b.back)));
  for (const r of rows) console.log(`${r.f.padEnd(24)} back ${r.back.toFixed(0).padStart(3)}°  gaze ${r.gaze.toFixed(0).padStart(3)}° down  turn ${r.turn.toFixed(0).padStart(3)}°  travel ${r.travel.toFixed(2)}  ${r.seconds.toFixed(1)} s`);
}
