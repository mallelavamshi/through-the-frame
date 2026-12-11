import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Vec3 } from '../../core/types';
import { Character } from '../../core/Character';
import { measure } from '../../core/fit';
import { matte } from '../../core/matte';

/** The island's bank runs along z at this x; the Seine lies to the left of it. */
export const BANK_X = -8;

/** The couple's afternoon loop (closed), starting large on the right of the first view. */
export const STROLL: Vec3[] = [[3.2, 0, 0.5], [-2, 0, -3.5], [-3, 0, -12], [2.5, 0, -17], [6.5, 0, -9], [5, 0, -3], [3.2, 0, 0.5]];

/** A path beside `points`, `side` metres to the walker's left, so two people can walk it together. */
export function besidePath(points: Vec3[], side: number): Vec3[] {
  const n = points.length;
  const closed = Math.hypot(points[0][0] - points[n - 1][0], points[0][2] - points[n - 1][2]) < 1e-6;
  return points.map((p, i) => {
    const prev = points[i > 0 ? i - 1 : closed ? n - 2 : 0];
    const next = points[i < n - 1 ? i + 1 : closed ? 1 : n - 1];
    let dx = next[0] - prev[0], dz = next[2] - prev[2];
    const len = Math.hypot(dx, dz) || 1;
    dx /= len; dz /= len;
    return [p[0] + dz * side, p[1], p[2] - dx * side] as Vec3;
  });
}

/** Length of a polyline in the ground plane. */
export function pathLength(points: Vec3[]): number {
  let s = 0;
  for (let i = 1; i < points.length; i++) s += Math.hypot(points[i][0] - points[i - 1][0], points[i][2] - points[i - 1][2]);
  return s;
}

export type CrowdModel = 'tophat_man' | 'parasol_lady' | 'girl' | 'fisher' | 'reclining_man' | 'seated_lady' | 'nurse' | 'old_lady' | 'soldier' | 'horn_player' | 'mother' | 'reader';

export interface Figure {
  model: CrowdModel;
  clip: string;
  /** Ground position (x, z). For a walker, where its path starts. */
  pos: [number, number];
  /** Facing (radians, 0 = towards the visitor's start, +z). */
  rot: number;
  /** Standing height in metres. */
  h: number;
  parasol?: string;
  path?: Vec3[];
  speed?: number;
}

const RED = '#c8452c', WHITE = '#ece6d6', LILAC = '#8576a8', DARK = '#2f2b33', BLUE = '#5c79a8';
const SOLDIERS: Vec3[] = [[-4, 0, -44], [4, 0, -40], [12, 0, -42]];
const FAR_WALK: Vec3[] = [[-6, 0, -52], [2, 0, -55], [10, 0, -52]];
const RIVER = -Math.PI / 2;

/**
 * Everyone else on the island, laid out after the painting: the boatman, the top-hatted man and the lady with the fan
 * resting in the shade by the river; the nurse and the old lady seen from behind; the mother and the girl in white;
 * the horn player; the soldiers; couples, parasols, readers and walkers going back into the light.
 */
export const CROWD: Figure[] = [
  // the shade by the river, front left
  { model: 'reclining_man', clip: 'recline', pos: [-5.6, -1.2], rot: -1.3, h: 1.75 },
  { model: 'tophat_man', clip: 'sit', pos: [-6.3, -2.6], rot: -1.5, h: 1.78 },
  { model: 'seated_lady', clip: 'sit', pos: [-5.4, -3.6], rot: -1.2, h: 1.66 },
  { model: 'fisher', clip: 'fish', pos: [-7.2, -15.5], rot: RIVER, h: 1.64 },
  // the middle of the lawn, inside the couple's loop
  { model: 'nurse', clip: 'sit', pos: [-0.2, -8.6], rot: Math.PI, h: 1.65 },
  { model: 'old_lady', clip: 'sit', pos: [0.7, -8.2], rot: 3.3, h: 1.6, parasol: RED },
  { model: 'mother', clip: 'idle', pos: [2.6, -11.6], rot: 0.25, h: 1.68, parasol: WHITE },
  { model: 'girl', clip: 'idle', pos: [3.3, -11.3], rot: 0.1, h: 1.1 },
  { model: 'seated_lady', clip: 'sit', pos: [0.4, -12.6], rot: 0.9, h: 1.66, parasol: LILAC },
  { model: 'reader', clip: 'sit', pos: [3.6, -6.4], rot: 0.5, h: 1.66 },
  // the right, in the shade of the trees
  { model: 'tophat_man', clip: 'sit', pos: [9.2, -4.5], rot: -2.0, h: 1.78 },
  { model: 'parasol_lady', clip: 'idle', pos: [10.0, -8.0], rot: -1.7, h: 1.68, parasol: DARK },
  { model: 'soldier', clip: 'idle', pos: [12.5, -14], rot: -1.8, h: 1.76 },
  { model: 'soldier', clip: 'idle', pos: [13.2, -14.6], rot: -1.8, h: 1.76 },
  { model: 'reader', clip: 'sit', pos: [10.5, -18], rot: -2.2, h: 1.66 },
  { model: 'mother', clip: 'stroll', pos: [11, -24], rot: 0, h: 1.68, parasol: BLUE, path: [[11, 0, -24], [6, 0, -28], [1, 0, -30]], speed: 0.5 },
  // further back, into the sun
  { model: 'horn_player', clip: 'horn', pos: [-5.6, -23], rot: RIVER, h: 1.75 },
  { model: 'parasol_lady', clip: 'idle', pos: [-3.8, -27], rot: 0.3, h: 1.68, parasol: RED },
  { model: 'tophat_man', clip: 'idle', pos: [-3.0, -27.4], rot: 0.3, h: 1.78 },
  { model: 'old_lady', clip: 'sit', pos: [2.0, -22], rot: 0.6, h: 1.6, parasol: BLUE },
  { model: 'nurse', clip: 'sit', pos: [5.2, -24.5], rot: -0.4, h: 1.65 },
  { model: 'girl', clip: 'idle', pos: [7.4, -21.0], rot: -0.6, h: 1.05 },
  { model: 'mother', clip: 'idle', pos: [8.1, -21.5], rot: -0.6, h: 1.68, parasol: WHITE },
  { model: 'seated_lady', clip: 'sit', pos: [-1.0, -32], rot: 1.2, h: 1.66 },
  { model: 'reader', clip: 'sit', pos: [4.0, -34], rot: 0.2, h: 1.66 },
  { model: 'parasol_lady', clip: 'idle', pos: [9.5, -31], rot: -0.3, h: 1.68, parasol: LILAC },
  { model: 'tophat_man', clip: 'idle', pos: [10.2, -31.3], rot: -0.3, h: 1.78 },
  { model: 'old_lady', clip: 'sit', pos: [-6.2, -33], rot: -1.3, h: 1.6 },
  { model: 'girl', clip: 'skip', pos: [-2, -36], rot: 0, h: 1.1, path: [[-2, 0, -36], [1.5, 0, -39], [-1.5, 0, -42]], speed: 1.1 },
  { model: 'mother', clip: 'idle', pos: [-5.2, -40], rot: 0.8, h: 1.68, parasol: RED },
  { model: 'nurse', clip: 'sit', pos: [13.5, -40], rot: -1.0, h: 1.65 },
  { model: 'fisher', clip: 'idle', pos: [-7.1, -44], rot: RIVER, h: 1.64 },
  { model: 'reclining_man', clip: 'recline', pos: [6.0, -45], rot: 2.0, h: 1.75 },
  // soldiers marching, a couple walking at the far end
  { model: 'soldier', clip: 'stroll', pos: [-4, -44], rot: 0, h: 1.76, path: SOLDIERS, speed: 0.9 },
  { model: 'soldier', clip: 'stroll', pos: [-3.5, -44.7], rot: 0, h: 1.76, path: besidePath(SOLDIERS, 0.8), speed: 0.9 * (pathLength(besidePath(SOLDIERS, 0.8)) / pathLength(SOLDIERS)) },
  { model: 'parasol_lady', clip: 'stroll', pos: [-6, -52], rot: 0, h: 1.68, parasol: WHITE, path: FAR_WALK, speed: 0.45 },
  { model: 'tophat_man', clip: 'stroll', pos: [-5.6, -52.7], rot: 0, h: 1.78, path: besidePath(FAR_WALK, 0.75), speed: 0.45 * (pathLength(besidePath(FAR_WALK, 0.75)) / pathLength(FAR_WALK)) },
];

/** A parasol, held at the shoulder, canopy tipped back. */
function parasol(color: string): THREE.Group {
  const g = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.25 });
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.26, 14, 1, true), cloth);
  canopy.position.y = 0.13;
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.95, 5), new THREE.MeshStandardMaterial({ color: '#3a2a1c', roughness: 1 }));
  stick.position.y = -0.3;
  g.add(canopy, stick);
  g.rotation.set(-0.3, 0, 0.18);
  return g;
}

/**
 * The sitting and lying motions V2Fun found are movements (stand, crouch, sit, stand again), not loops. These are the
 * stretches of each clip, as fractions of its length, that are seated (or lying) throughout, chosen from contact sheets.
 */
export const HOLD: Record<string, [number, number]> = { sit: [0.68, 0.88], recline: [0.62, 0.76] };

/** Clip time for a held figure: a slow drift back and forth inside its window, like someone shifting their weight. */
export function holdTime(window: [number, number], duration: number, t: number, phase: number): number {
  const k = 0.5 + 0.5 * Math.sin(t * 0.22 + phase);
  return (window[0] + (window[1] - window[0]) * k) * duration;
}

interface Member { ch: Character; acc: number; far: boolean; head: THREE.Object3D | null; spine: THREE.Object3D | null; phase: number; hold: { action: THREE.AnimationAction; window: [number, number] } | null }

/** The crowd, alive: each figure its own skeleton and mixer; the far ones animate at a third of the rate. */
export class Crowd {
  readonly figures: Member[] = [];
  private frame = 0;
  private time = 0;
  private tmp = new THREE.Vector3();

  constructor(parent: THREE.Object3D, models: Partial<Record<CrowdModel, GLTF>>, opts: { shadows: boolean; start: [number, number] }) {
    for (const f of CROWD) {
      const g = models[f.model];
      if (!g) continue;
      const ch = Character.fromGLTF(g);
      if (!ch.action(f.clip)) continue;
      matte(ch.root, 0.22);
      // scale by the bind-pose height, so sitting and lying figures keep a person's size
      const s = f.h / Math.max(0.2, measure(ch.root).getSize(this.tmp).y);
      ch.play(f.clip, { fade: 0 });
      const window = HOLD[f.clip];
      const phase = Math.random() * 6.28;
      const action = ch.action(f.clip)!;
      if (window) {
        // seated: the clip time is set by hand each update, so the mixer must not advance it
        action.timeScale = 0;
        action.time = holdTime(window, action.getClip().duration, 0, phase);
        ch.update(0);
      } else ch.update(Math.random() * 3);
      const held = !!window;
      const b = measure(ch.root);
      ch.root.children[0].position.y -= b.min.y;
      ch.root.scale.setScalar(s);
      const near = Math.hypot(f.pos[0] - opts.start[0], f.pos[1] - opts.start[1]) < 30;
      ch.root.traverse((o) => { o.castShadow = opts.shadows && near; });
      if (f.parasol) {
        const p = parasol(f.parasol);
        p.position.set(0.24 / s, ((b.max.y - b.min.y) + 0.22 / s), 0);
        p.scale.setScalar(1 / s);
        ch.root.add(p);
      }
      if (f.path) ch.followPath(f.path, f.speed ?? 0.6, true);
      else {
        ch.root.position.set(f.pos[0], 0, f.pos[1]);
        ch.root.rotation.y = f.rot;
      }
      parent.add(ch.root);
      this.figures.push({
        ch, acc: 0, far: !near, phase,
        hold: window ? { action, window } : null,
        head: held ? ch.root.getObjectByName('Head') ?? null : null,
        spine: held ? ch.root.getObjectByName('Spine1') ?? null : null,
      });
    }
  }

  update(dt: number, viewer: THREE.Vector3 | null): void {
    this.frame++;
    this.time += dt;
    for (const [i, f] of this.figures.entries()) {
      f.acc += dt;
      const far = viewer ? f.ch.root.position.distanceTo(viewer) > 30 : f.far;
      if (far && (this.frame + i) % 3 !== 0) continue;
      if (f.hold) f.hold.action.time = holdTime(f.hold.window, f.hold.action.getClip().duration, this.time, f.phase);
      f.ch.update(f.acc);
      f.acc = 0;
      // the seated ones are still alive: a slow look around, a little sway (the mixer resets these every update)
      const t = this.time * 0.35 + f.phase;
      f.head?.rotateY(0.22 * Math.sin(t) + 0.08 * Math.sin(t * 2.7));
      f.spine?.rotateZ(0.035 * Math.sin(t * 0.8 + 1));
    }
  }
}
