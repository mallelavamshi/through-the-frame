import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { AppEvent, AppState, CameraPose, Vec3, World, WorldId } from './types';
import { nextState } from './state';
import { easeInOutCubic, lerpPose } from './Transition';
import { clampToBounds, type Controls } from './Controls';
import { Hotspots } from './Hotspots';
import { PaintingOverlay } from './PaintingOverlay';
import { url } from './assets';
import type { Gallery } from '../gallery/Gallery';
import { WORLD_INFO } from '../content/worlds';
import * as ui from '../ui/overlay';
import { sound } from './Sound';
import type { Avatar } from './Avatar';

interface Anim { t: number; dur: number; step(k: number): void; resolve(): void }

export const TIMING = { toFrame: 1.6, dissolve: 1.4, stepIn: 1.5, stepBack: 1.2, reform: 1.0, pullBack: 1.4 };

function poseOf(cam: THREE.PerspectiveCamera): CameraPose {
  const dir = new THREE.Vector3();
  cam.getWorldDirection(dir);
  const p = cam.position;
  return { position: [p.x, p.y, p.z], target: [p.x + dir.x, p.y + dir.y, p.z + dir.z], fov: cam.fov };
}

/** Walk `dist` metres forward from a pose (horizontal only), staying inside bounds. */
export function stepForward(pose: CameraPose, dist: number, bounds: World['bounds']): CameraPose {
  const dx = pose.target[0] - pose.position[0];
  const dz = pose.target[2] - pose.position[2];
  const len = Math.hypot(dx, dz) || 1;
  const c = clampToBounds({ x: pose.position[0] + (dx / len) * dist, z: pose.position[2] + (dz / len) * dist }, bounds);
  const mx = c.x - pose.position[0], mz = c.z - pose.position[2];
  const target: Vec3 = [pose.target[0] + mx, pose.target[1], pose.target[2] + mz];
  return { position: [c.x, pose.position[1], c.z], target, fov: pose.fov };
}

/** Where the avatar starts in a world: a few steps ahead of the landing view, facing along it, inside the disc. */
export function spawnFor(pose: CameraPose, bounds: World['bounds']): { at: { x: number; z: number }; facing: number } {
  const dx = pose.target[0] - pose.position[0];
  const dz = pose.target[2] - pose.position[2];
  const len = Math.hypot(dx, dz) || 1;
  const at = clampToBounds({ x: pose.position[0] + (dx / len) * 2.8, z: pose.position[2] + (dz / len) * 2.8 }, bounds);
  return { at, facing: Math.atan2(dx, dz) };
}

export class SceneManager {
  state: AppState = 'gallery';
  entries = 0;
  current: World | null = null;
  readonly hotspots = new Hotspots();
  private active: 'gallery' | 'world' = 'gallery';
  private factories = new Map<WorldId, () => Promise<World>>();
  private worlds = new Map<WorldId, Promise<World>>();
  private composers = new Map<WorldId, EffectComposer>();
  private readonly galleryToneMapping: THREE.ToneMapping;
  private anims: Anim[] = [];
  private overlay = new PaintingOverlay();
  private returnPose: CameraPose | null = null;

  constructor(
    private renderer: THREE.WebGLRenderer,
    private camera: THREE.PerspectiveCamera,
    private gallery: Gallery,
    private controls: Controls,
    private avatar: Avatar,
  ) {
    this.galleryToneMapping = renderer.toneMapping;
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') void this.exit(); });
  }

  register(id: WorldId, factory: () => Promise<World>): void { this.factories.set(id, factory); }

  private dispatch(e: AppEvent): boolean {
    const n = nextState(this.state, e);
    const changed = n !== this.state;
    this.state = n;
    document.body.dataset.state = n;
    return changed;
  }

  private loadWorld(id: WorldId): Promise<World> {
    let p = this.worlds.get(id);
    if (!p) {
      const f = this.factories.get(id);
      if (!f) return Promise.reject(new Error(`no world registered for ${id}`));
      p = f().then(async (w) => {
        await Promise.all([w.load((x) => ui.setProgress(x)), this.avatar.load()]);
        // compile every shader now, while the progress bar shows, not mid-dissolve
        await this.renderer.compileAsync(w.scene, this.camera);
        return w;
      });
      p.catch(() => this.worlds.delete(id));
      this.worlds.set(id, p);
    }
    return p;
  }

  async enter(id: WorldId): Promise<void> {
    if (!this.dispatch({ type: 'click-painting', world: id })) return;
    this.entries++;
    this.controls.enabled = false;
    this.hotspots.hideNote();
    this.returnPose = poseOf(this.camera);
    const loading = this.loadWorld(id);
    loading.catch(() => {});
    const framed = this.gallery.framePoseFor(id, this.camera.aspect);
    await this.tweenTo(framed, TIMING.toFrame);

    let world: World;
    let settled = false;
    loading.then(() => { settled = true; }, () => { settled = true; });
    await Promise.resolve();
    if (!settled) ui.setProgress(0);
    try {
      world = await loading;
    } catch {
      ui.setProgress(null);
      this.dispatch({ type: 'load-failed' });
      ui.showError(() => void this.dismissError());
      return;
    }
    ui.setProgress(null);

    // Match cut: the painting on screen dissolves into the live world behind it.
    this.overlay.show(url(WORLD_INFO[id].painting), this.paintingRectNdc(id, framed), this.camera.aspect);
    this.overlay.setProgress(0);
    sound.oneShot('warp_in');
    sound.setPlace(id);
    this.showWorld(world);
    this.applyPose(world.startPose);
    await this.tween(TIMING.dissolve, (k) => this.overlay.setProgress(k));
    this.overlay.hide();

    // the visitor's avatar stands a few steps in; the camera settles behind it
    this.controls.setBounds(world.bounds);
    const spawn = spawnFor(world.startPose, world.bounds);
    world.scene.add(this.avatar.root);
    this.controls.follow(this.avatar, spawn.at, world.bounds.ground ?? 0, spawn.facing);
    await this.tweenTo(this.controls.followPoseNow(), TIMING.stepIn);
    this.controls.enabled = true;
    this.dispatch({ type: 'transition-done' });
    ui.setBackButton(true, () => void this.exit());
  }

  async exit(): Promise<void> {
    if (!this.current || !this.dispatch({ type: 'exit' })) return;
    const world = this.current;
    this.controls.enabled = false;
    this.controls.unfollow();
    this.hotspots.hideNote();
    ui.setBackButton(false);
    await this.tweenTo(world.startPose, TIMING.stepBack);

    const framed = this.gallery.framePoseFor(world.id, this.camera.aspect);
    this.overlay.show(url(WORLD_INFO[world.id].painting), this.paintingRectNdc(world.id, framed), this.camera.aspect);
    sound.oneShot('warp_out');
    await this.tween(TIMING.reform, (k) => this.overlay.setProgress(1 - k));
    sound.setPlace('gallery');
    world.scene.remove(this.avatar.root);
    this.showGallery();
    this.applyPose(framed);
    this.overlay.hide();

    const back = this.returnPose ?? this.gallery.startPose;
    await this.tweenTo(back, TIMING.pullBack);
    this.controls.setPose(back);
    this.controls.setBounds(this.gallery.bounds);
    this.controls.enabled = true;
    this.dispatch({ type: 'transition-done' });
  }

  private async dismissError(): Promise<void> {
    if (!this.dispatch({ type: 'dismiss-error' })) return;
    ui.hideError();
    const back = this.returnPose ?? this.gallery.startPose;
    await this.tweenTo(back, TIMING.pullBack);
    this.controls.setPose(back);
    this.controls.setBounds(this.gallery.bounds);
    this.controls.enabled = true;
  }

  private showWorld(w: World): void {
    this.current = w;
    this.active = 'world';
    this.renderer.toneMapping = w.toneMapping ?? this.galleryToneMapping;
    this.hotspots.clear();
    for (const h of w.hotspots) this.hotspots.add(h, w.scene, h.markerScale);
    if (!this.composers.has(w.id)) {
      const passes = w.passes(this.renderer, this.camera);
      if (passes.length) {
        const c = new EffectComposer(this.renderer);
        c.addPass(new RenderPass(w.scene, this.camera));
        for (const p of passes) c.addPass(p);
        c.addPass(new OutputPass());
        this.composers.set(w.id, c);
      }
    }
  }

  private showGallery(): void {
    this.active = 'gallery';
    this.renderer.toneMapping = this.galleryToneMapping;
    this.hotspots.clear();
    this.current = null;
  }

  /** NDC rectangle the painting occupies when the camera is at `pose`. */
  private paintingRectNdc(id: WorldId, pose: CameraPose): THREE.Vector4 {
    const cam = this.camera.clone();
    cam.position.set(...pose.position);
    cam.fov = pose.fov;
    cam.updateProjectionMatrix();
    cam.lookAt(new THREE.Vector3(...pose.target));
    cam.updateMatrixWorld();
    const m = this.gallery.paintingMeshes[id];
    m.geometry.computeBoundingBox();
    const bb = m.geometry.boundingBox!;
    const pts = [new THREE.Vector3(bb.min.x, bb.min.y, 0), new THREE.Vector3(bb.max.x, bb.max.y, 0)].map((v) => m.localToWorld(v).project(cam));
    return new THREE.Vector4(Math.min(pts[0].x, pts[1].x), Math.min(pts[0].y, pts[1].y), Math.max(pts[0].x, pts[1].x), Math.max(pts[0].y, pts[1].y));
  }

  private applyPose(p: CameraPose): void {
    this.camera.position.set(...p.position);
    if (this.camera.fov !== p.fov) { this.camera.fov = p.fov; this.camera.updateProjectionMatrix(); }
    this.camera.lookAt(new THREE.Vector3(...p.target));
  }

  private tween(dur: number, step: (k: number) => void): Promise<void> {
    return new Promise((resolve) => { step(0); this.anims.push({ t: 0, dur, step, resolve }); });
  }

  private tweenTo(to: CameraPose, dur: number): Promise<void> {
    const from = poseOf(this.camera);
    // keep the look target a sensible distance away so the interpolated view direction stays stable
    return this.tween(dur, (k) => this.applyPose(lerpPose(from, to, easeInOutCubic(k))));
  }

  resize(w: number, h: number): void {
    for (const c of this.composers.values()) c.setSize(w, h);
  }

  setPixelRatio(ratio: number): void {
    for (const c of this.composers.values()) c.setPixelRatio(ratio);
  }

  update(dt: number, t: number): void {
    for (const a of [...this.anims]) {
      a.t = Math.min(a.dur, a.t + dt);
      a.step(a.dur > 0 ? a.t / a.dur : 1);
      if (a.t >= a.dur) { this.anims.splice(this.anims.indexOf(a), 1); a.resolve(); }
    }
    if (this.active === 'world' && this.current) {
      this.avatar.update(dt);
      this.current.update(dt, t);
      this.hotspots.update(t);
      const c = this.composers.get(this.current.id);
      if (c) c.render(dt); else this.renderer.render(this.current.scene, this.camera);
    } else {
      this.gallery.update(dt, t);
      this.renderer.render(this.gallery.scene, this.camera);
    }
    this.overlay.render(this.renderer);
  }

  /** Render once without advancing time (for pixel reads in tests). */
  renderNow(): void {
    if (this.active === 'world' && this.current) {
      const c = this.composers.get(this.current.id);
      if (c) c.render(0); else this.renderer.render(this.current.scene, this.camera);
    } else this.renderer.render(this.gallery.scene, this.camera);
  }
}
