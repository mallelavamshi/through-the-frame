import * as THREE from 'three';
import type { CameraPose, Vec3, WalkBounds } from './types';

const MAX_PITCH = (80 * Math.PI) / 180;
const WALK_SPEED = 2.5; // m/s
const DRAG_SENSITIVITY = 0.0035;
const DRAG_THRESHOLD_PX = 5;

/** Keep an XZ point inside a walkable disc. */
export function clampToBounds(p: { x: number; z: number }, b: WalkBounds): { x: number; z: number } {
  const dx = p.x - b.center[0];
  const dz = p.z - b.center[1];
  const d = Math.hypot(dx, dz);
  if (d <= b.radius) return { x: p.x, z: p.z };
  const k = b.radius / d;
  return { x: b.center[0] + dx * k, z: b.center[1] + dz * k };
}

/** Grab-the-world look: drag right turns the view left, drag down tilts it up. Pitch clamped to ±80°. */
export function applyLook(yaw: number, pitch: number, dx: number, dy: number, sens: number): { yaw: number; pitch: number } {
  const p = pitch + dy * sens;
  return { yaw: yaw + dx * sens, pitch: Math.max(-MAX_PITCH, Math.min(MAX_PITCH, p)) };
}

/**
 * Third-person camera: orbiting `target` (the avatar's head) at `dist`. yaw follows the first-person
 * convention (camera looks along (-sin yaw, -cos yaw)); pitch raises the camera. Never below ground + 0.3 m.
 */
export function followPose(target: Vec3, yaw: number, pitch: number, dist: number, fov: number, ground: number, lift = 0): CameraPose {
  const c = Math.cos(pitch);
  const y = Math.max(ground + 0.3, target[1] + Math.sin(pitch) * dist);
  // `lift` aims above the head: the avatar drops low in the frame and the world's sky fills it
  return { position: [target[0] + Math.sin(yaw) * c * dist, y, target[2] + Math.cos(yaw) * c * dist], target: [target[0], target[1] + lift, target[2]], fov };
}

/** Walk `dist` metres relative to a camera yaw (f forward, s right), sliding along the disc edge. */
export function moveOnDisc(p: { x: number; z: number }, yaw: number, f: number, s: number, dist: number, b: WalkBounds): { x: number; z: number } {
  const len = Math.hypot(f, s) || 1;
  const k = dist / len;
  const sinY = Math.sin(yaw), cosY = Math.cos(yaw);
  return clampToBounds({ x: p.x + (-sinY * f + cosY * s) * k, z: p.z + (-cosY * f - sinY * s) * k }, b);
}

/** What the follow camera drives: the visitor's avatar. */
export interface Followed { root: THREE.Object3D; setWalking(on: boolean): void }

const FOLLOW = { speed: 1.6, dist: 3.4, head: 1.45, pitch: 0.2, minPitch: -0.25, maxPitch: 1.1, turn: 9 };

/** Drag-to-look + WASD/arrow walking, clamped to a walk disc; or, in follow mode, the same keys walk the avatar. */
export class Controls {
  enabled = false;
  /** True if the most recent pointer press moved far enough to count as a drag (so it is not a click). */
  dragged = false;
  private yaw = 0;
  private pitch = 0;
  private bounds: WalkBounds | null = null;
  private keys = new Set<string>();
  private followed: Followed | null = null;
  private ground = 0;
  private orbit = { yaw: 0, pitch: FOLLOW.pitch };
  private heading = 0;
  /** A debug pose holds the camera still in follow mode until the visitor moves or drags. */
  private posed = false;

  get mode(): 'look' | 'follow' { return this.followed ? 'follow' : 'look'; }

  /** Hand the keys to an avatar standing at `at` facing `facing` (radians, model +z forward); the camera trails it. */
  follow(a: Followed, at: { x: number; z: number }, ground: number, facing: number): void {
    this.followed = a;
    this.ground = ground;
    this.heading = facing;
    this.orbit = { yaw: facing - Math.PI, pitch: FOLLOW.pitch };
    this.posed = false;
    a.root.position.set(at.x, ground, at.z);
    a.root.rotation.y = facing;
  }

  unfollow(): void {
    this.followed?.setWalking(false);
    this.followed = null;
  }

  /** Where the follow camera wants to be right now. */
  followPoseNow(): CameraPose {
    const p = this.followed?.root.position ?? this.camera.position;
    return followPose([p.x, this.ground + FOLLOW.head, p.z], this.orbit.yaw, this.orbit.pitch, FOLLOW.dist, this.camera.fov, this.ground, this.bounds?.followLift ?? 0);
  }
  private pointer: { id: number; x: number; y: number; sx: number; sy: number } | null = null;

  constructor(private camera: THREE.PerspectiveCamera, dom: HTMLElement) {
    dom.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
    window.addEventListener('blur', () => this.keys.clear());
  }

  /** True while a walk key is held and walking is allowed (drives the footsteps). */
  get moving(): boolean {
    if (!this.enabled) return false;
    for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) if (this.keys.has(k)) return true;
    return false;
  }

  setBounds(b: WalkBounds | null): void {
    this.bounds = b;
  }

  setPose(p: CameraPose): void {
    if (this.followed) this.posed = true;
    this.camera.position.set(...p.position);
    this.camera.fov = p.fov;
    this.camera.updateProjectionMatrix();
    const dir = new THREE.Vector3(...p.target).sub(this.camera.position).normalize();
    this.yaw = Math.atan2(-dir.x, -dir.z);
    this.pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1));
    this.applyRotation();
  }

  update(dt: number): void {
    if (!this.enabled) return;
    let f = 0, s = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) f += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) f -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) s += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) s -= 1;
    if (this.followed) { this.updateFollow(dt, f, s); return; }
    if ((f !== 0 || s !== 0) && this.bounds) {
      const len = Math.hypot(f, s);
      const step = (WALK_SPEED * dt) / len;
      const sinY = Math.sin(this.yaw), cosY = Math.cos(this.yaw);
      // forward = (-sin yaw, -cos yaw), right = (cos yaw, -sin yaw)
      const x = this.camera.position.x + (-sinY * f + cosY * s) * step;
      const z = this.camera.position.z + (-cosY * f - sinY * s) * step;
      const c = clampToBounds({ x, z }, this.bounds);
      this.camera.position.set(c.x, this.bounds.eyeHeight, c.z);
    }
  }

  private updateFollow(dt: number, f: number, s: number): void {
    const a = this.followed!;
    const moving = (f !== 0 || s !== 0) && this.bounds !== null;
    if (moving) {
      this.posed = false;
      const from = a.root.position;
      const to = moveOnDisc({ x: from.x, z: from.z }, this.orbit.yaw, f, s, FOLLOW.speed * dt, this.bounds!);
      const dx = to.x - from.x, dz = to.z - from.z;
      if (Math.hypot(dx, dz) > 1e-5) {
        const want = Math.atan2(dx, dz);
        let d = want - this.heading;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        this.heading += d * Math.min(1, FOLLOW.turn * dt);
      }
      a.root.position.set(to.x, this.ground, to.z);
      a.root.rotation.y = this.heading;
    }
    a.setWalking(moving);
    if (this.posed) return;
    const p = this.followPoseNow();
    const k = 1 - Math.exp(-dt * 10);
    this.camera.position.lerp(new THREE.Vector3(...p.position), k);
    this.camera.lookAt(new THREE.Vector3(...p.target));
  }

  private applyRotation(): void {
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  private onDown = (e: PointerEvent): void => {
    this.dragged = false;
    this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY };
  };

  private onMove = (e: PointerEvent): void => {
    if (!this.pointer || e.pointerId !== this.pointer.id) return;
    const dx = e.clientX - this.pointer.x, dy = e.clientY - this.pointer.y;
    this.pointer.x = e.clientX;
    this.pointer.y = e.clientY;
    if (Math.hypot(e.clientX - this.pointer.sx, e.clientY - this.pointer.sy) > DRAG_THRESHOLD_PX) this.dragged = true;
    if (!this.enabled) return;
    if (this.followed) {
      this.posed = false;
      this.orbit.yaw += dx * DRAG_SENSITIVITY;
      this.orbit.pitch = Math.max(FOLLOW.minPitch, Math.min(FOLLOW.maxPitch, this.orbit.pitch + dy * DRAG_SENSITIVITY));
      return;
    }
    const r = applyLook(this.yaw, this.pitch, dx, dy, DRAG_SENSITIVITY);
    this.yaw = r.yaw;
    this.pitch = r.pitch;
    this.applyRotation();
  };

  private onUp = (e: PointerEvent): void => {
    if (this.pointer && e.pointerId === this.pointer.id) this.pointer = null;
  };

  private onKey = (e: KeyboardEvent): void => {
    if (e.type === 'keydown') this.keys.add(e.code);
    else this.keys.delete(e.code);
  };
}
