import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadGLB } from './assets';
import type { Vec3 } from './types';

interface GLTFLike { scene: THREE.Object3D; animations: THREE.AnimationClip[] }

/**
 * A rigged V2Fun character: one instance of a GLB with its animation clips.
 * Clip names are lowercase motion names (walk, wave, row, brace, stroll, fish, skip, idle).
 */
export class Character {
  /** Position and turn this; the model sits inside it untouched. */
  readonly root = new THREE.Group();
  readonly clips: string[];
  current: string | null = null;

  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private readonly pingPong = new Set<string>();
  private reacting: { action: THREE.AnimationAction; listener: (e: { action: THREE.AnimationAction }) => void; resolve: () => void } | null = null;
  private path: { points: THREE.Vector3[]; speed: number; loop: boolean; seg: number; t: number } | null = null;

  static async load(path: string): Promise<Character> {
    return Character.fromGLTF(await loadGLB(path));
  }

  /** A fresh, independent instance (own skeleton and mixer) of a loaded GLTF. */
  static fromGLTF(gltf: GLTFLike): Character {
    return new Character(gltf);
  }

  private constructor(gltf: GLTFLike) {
    const model = cloneSkinned(gltf.scene);
    this.root.add(model);
    this.mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) {
      const name = clip.name.toLowerCase();
      if (!this.actions.has(name)) this.actions.set(name, this.mixer.clipAction(clip));
    }
    this.clips = [...this.actions.keys()];
  }

  action(name: string): THREE.AnimationAction | undefined {
    return this.actions.get(name);
  }

  /**
   * Play `name`: looping by default, once with `loop: false`. `pingPong` loops forward and back
   * (remembered for the clip, so a reaction returns to it the same way).
   */
  play(name: string, opts: { loop?: boolean; fade?: number; pingPong?: boolean } = {}): void {
    const next = this.actions.get(name);
    if (!next) return;
    const { loop = true, fade = 0.3 } = opts;
    if (opts.pingPong !== undefined) {
      if (opts.pingPong) this.pingPong.add(name); else this.pingPong.delete(name);
    }
    const prev = this.current ? this.actions.get(this.current) : undefined;
    if (prev === next && next.isRunning() && loop) return;
    next.reset();
    next.setLoop(!loop ? THREE.LoopOnce : this.pingPong.has(name) ? THREE.LoopPingPong : THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = !loop;
    next.fadeIn(fade).play();
    if (prev && prev !== next) prev.fadeOut(fade);
    this.current = name;
  }

  /** Play `name` once, then go back to `then`. Resolves when the reaction ends. */
  react(name: string, then: string): Promise<void> {
    const action = this.actions.get(name);
    if (!action) return Promise.resolve();
    this.endReaction();
    return new Promise<void>((resolve) => {
      const listener = (e: { action: THREE.AnimationAction }) => {
        if (e.action !== action) return;
        this.endReaction();
        this.play(then, { fade: 0.25 });
      };
      this.mixer.addEventListener('finished', listener);
      this.reacting = { action, listener, resolve };
      this.play(name, { loop: false, fade: 0.2 });
    });
  }

  private endReaction(): void {
    if (!this.reacting) return;
    const { listener, resolve } = this.reacting;
    this.mixer.removeEventListener('finished', listener);
    this.reacting = null;
    resolve();
  }

  /**
   * Walk the root along `points` at `speed` m/s, facing the way it moves (models face +Z).
   * With `loop`, a closed path (last point = first) repeats; an open one goes back and forth.
   */
  followPath(points: Vec3[], speed: number, loop: boolean): void {
    const pts = points.map((p) => new THREE.Vector3(...p));
    if (pts.length < 2) { this.path = null; return; }
    this.root.position.copy(pts[0]);
    this.path = { points: pts, speed, loop, seg: 0, t: 0 };
    this.face(pts[0], pts[1]);
  }

  private face(from: THREE.Vector3, to: THREE.Vector3): void {
    const dx = to.x - from.x, dz = to.z - from.z;
    if (dx * dx + dz * dz > 1e-9) this.root.rotation.y = Math.atan2(dx, dz);
  }

  update(dt: number): void {
    this.mixer.update(dt);
    const path = this.path;
    if (!path || this.reacting) return;
    let move = path.speed * dt;
    while (move > 0) {
      const a = path.points[path.seg], b = path.points[path.seg + 1];
      const len = a.distanceTo(b);
      const left = len * (1 - path.t);
      if (move < left) {
        path.t += move / len;
        move = 0;
      } else {
        move -= left;
        path.seg++;
        path.t = 0;
        if (path.seg >= path.points.length - 1) {
          if (!path.loop) { this.root.position.copy(b); this.path = null; return; }
          const closed = path.points[0].distanceTo(b) < 1e-6;
          if (!closed) path.points.reverse();
          path.seg = 0;
        }
      }
      const p = path.points[path.seg], q = path.points[path.seg + 1];
      this.root.position.lerpVectors(p, q, path.t);
      this.face(p, q);
    }
  }
}
