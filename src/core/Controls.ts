import * as THREE from 'three';
import type { CameraPose, WalkBounds } from './types';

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

/** Drag-to-look + WASD/arrow walking, clamped to a walk disc. */
export class Controls {
  enabled = false;
  /** True if the most recent pointer press moved far enough to count as a drag (so it is not a click). */
  dragged = false;
  private yaw = 0;
  private pitch = 0;
  private bounds: WalkBounds | null = null;
  private keys = new Set<string>();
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
