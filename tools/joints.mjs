// Estimate the 14 rig joints V2Fun's POST /motions/riggings needs, from a T-posed character mesh.
// Convention (captured from the V2Fun workspace's own rig request, 2026-12-10):
//   model centred on its bounding box and scaled so its largest extent spans -1..1; +Y up;
//   the character faces +Z, so its own left (the "_L" joints) is +X.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder } from 'meshoptimizer';

async function io() {
  await MeshoptDecoder.ready;
  return new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
    'draco3d.decoder': await draco3d.createDecoderModule(),
    'meshopt.decoder': MeshoptDecoder,
  });
}

/** All vertex positions in world space, as a flat Float32Array. */
export async function worldPositions(file) {
  const doc = await (await io()).read(file);
  const out = [];
  for (const scene of doc.getRoot().listScenes()) {
    scene.traverse((node) => {
      const mesh = node.getMesh();
      if (!mesh) return;
      const m = node.getWorldMatrix();
      for (const prim of mesh.listPrimitives()) {
        const pos = prim.getAttribute('POSITION');
        if (!pos) continue;
        const v = [0, 0, 0];
        for (let i = 0; i < pos.getCount(); i++) {
          pos.getElement(i, v);
          out.push(
            m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12],
            m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13],
            m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14],
          );
        }
      }
    });
  }
  return Float32Array.from(out);
}

/** Centre on the bbox and scale the largest extent to -1..1 (the rigging endpoint's space). */
export function normalise(p) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) {
    if (p[i + k] < min[k]) min[k] = p[i + k];
    if (p[i + k] > max[k]) max[k] = p[i + k];
  }
  const c = [0, 1, 2].map((k) => (min[k] + max[k]) / 2);
  const s = 2 / Math.max(...[0, 1, 2].map((k) => max[k] - min[k]));
  const q = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) q[i + k] = (p[i + k] - c[k]) * s;
  return q;
}

const r6 = (v) => v.map((x) => Math.round(x * 1e6) / 1e6);

/** Centroid of the vertices that pass `keep`; null when none do. */
function centroid(p, keep) {
  let n = 0, x = 0, y = 0, z = 0;
  for (let i = 0; i < p.length; i += 3) {
    if (!keep(p[i], p[i + 1], p[i + 2])) continue;
    n++; x += p[i]; y += p[i + 1]; z += p[i + 2];
  }
  return n ? [x / n, y / n, z / n] : null;
}

/**
 * Joints from normalised T-pose vertices. Heights are fractions of the figure's height, fitted to
 * the joints V2Fun's own detector placed on a T-posed adult (ankle .10, knee .305, hip .513,
 * pelvis .54, head = shoulder + .095); the arms come from the mesh itself.
 */
export function estimateJoints(p) {
  let ymin = Infinity, ymax = -Infinity, xmin = Infinity, xmax = -Infinity;
  for (let i = 0; i < p.length; i += 3) {
    ymin = Math.min(ymin, p[i + 1]); ymax = Math.max(ymax, p[i + 1]);
    xmin = Math.min(xmin, p[i]); xmax = Math.max(xmax, p[i]);
  }
  const H = ymax - ymin;
  const at = (f) => ymin + f * H;
  const slab = H * 0.015;

  // Arms: vertices far out to the side are arm; their mean height is the arm line.
  const armL = centroid(p, (x) => x > xmax * 0.6);
  const armR = centroid(p, (x) => x < xmin * 0.6);
  const armY = ((armL?.[1] ?? at(0.78)) + (armR?.[1] ?? at(0.78))) / 2;

  // Torso half-width just under the armpits.
  let torso = 0;
  for (let i = 0; i < p.length; i += 3) {
    const y = p[i + 1];
    if (y < armY - 0.12 * H && y > armY - 0.16 * H) torso = Math.max(torso, Math.abs(p[i]));
  }
  if (!torso) torso = 0.09 * H;

  // A point on the arm centre line at a given x: centroid of a thin vertical cut through the arm.
  const armAt = (x) => {
    const w = Math.max(0.015, Math.abs(x) * 0.04);
    return centroid(p, (vx, vy) => Math.abs(vx - x) < w && vy > armY - 0.12 * H) ?? [x, armY, 0];
  };
  const shoulderX = torso * 0.92;
  const arm = (sign, tip) => {
    const wristX = shoulderX * sign + 0.79 * (tip - shoulderX * sign);
    const elbowX = (shoulderX * sign + wristX) / 2;
    const s = armAt(shoulderX * sign);
    return { shoulder: [shoulderX * sign, Math.max(s[1], armY), s[2]], elbow: armAt(elbowX), wrist: armAt(wristX) };
  };
  const L = arm(1, xmax), R = arm(-1, xmin);

  // Legs: centroid of each half of a thin horizontal slab.
  const leg = (f, side) => {
    const y = at(f);
    const c = centroid(p, (x, vy) => Math.abs(vy - y) < slab && Math.sign(x) === side && Math.abs(x) < torso * 1.6);
    return c ? [c[0], y, c[2]] : [side * 0.1, y, 0];
  };
  const mid = (f) => {
    const y = at(f);
    const c = centroid(p, (x, vy) => Math.abs(vy - y) < slab && Math.abs(x) < torso * 1.6);
    return c ? [c[0], y, c[2]] : [0, y, 0];
  };
  const shoulderY = (L.shoulder[1] + R.shoulder[1]) / 2;
  const headY = shoulderY + 0.095 * H;
  const headC = centroid(p, (x, vy) => Math.abs(vy - headY) < slab && Math.abs(x) < torso) ?? [0, headY, 0];

  return Object.fromEntries(Object.entries({
    head: [headC[0], headY, headC[2]],
    shoulder_L: L.shoulder, shoulder_R: R.shoulder,
    elbow_L: L.elbow, elbow_R: R.elbow,
    wrist_L: L.wrist, wrist_R: R.wrist,
    pelvis: mid(0.54),
    hip_L: leg(0.513, 1), hip_R: leg(0.513, -1),
    knee_L: leg(0.305, 1), knee_R: leg(0.305, -1),
    ankle_L: leg(0.1, 1), ankle_R: leg(0.1, -1),
  }).map(([k, v]) => [k, r6(v)]));
}

export async function jointsFor(file) {
  return estimateJoints(normalise(await worldPositions(file)));
}

if (process.argv[1]?.endsWith('joints.mjs') && process.argv[2]) {
  console.log(JSON.stringify(await jointsFor(process.argv[2]), null, 1));
}
