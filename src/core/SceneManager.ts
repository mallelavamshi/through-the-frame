import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { AppEvent, AppState, CameraPose, World, WorldId } from './types';
import { nextState } from './state';
import { easeInOutCubic, lerpPose } from './Transition';
import { clampToBounds, type Controls } from './Controls';
import { Hotspots, markerTexture } from './Hotspots';
import { Warp, Dust, JUMP, warpLook, fallPose } from './Warp';
import { url } from './assets';
import type { Gallery } from '../gallery/Gallery';
import { WORLD_INFO } from '../content/worlds';
import * as ui from '../ui/overlay';
import { sound } from './Sound';
import type { Avatar } from './Avatar';
import { INTRO, MUSEUM, doorOpen, introPose } from '../gallery/Museum';
import { showEnterPrompt } from '../ui/overlay';
import { Stillness, drawables } from './prep';

interface Anim { t: number; dur: number; step(k: number): void; resolve(): void }

export const TIMING = { toFrame: 1.0, pullBack: 1.0 };

function poseOf(cam: THREE.PerspectiveCamera): CameraPose {
  const dir = new THREE.Vector3();
  cam.getWorldDirection(dir);
  const p = cam.position;
  return { position: [p.x, p.y, p.z], target: [p.x + dir.x, p.y + dir.y, p.z + dir.z], fov: cam.fov };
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
  private warp = new Warp();
  private dust = new Dust();
  private returnPose: CameraPose | null = null;
  /** Load progress is only shown if the tunnel has to wait for it. */
  private progress = { shown: false, value: 0 };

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

  /** Load (and compile) a world ahead of time: the demo recorder warms every world before its first frame. */
  async preload(id: WorldId): Promise<World> {
    const w = await this.loadWorld(id);
    await this.prime(w);
    return w;
  }

  private loadWorld(id: WorldId): Promise<World> {
    let p = this.worlds.get(id);
    if (!p) {
      const f = this.factories.get(id);
      if (!f) return Promise.reject(new Error(`no world registered for ${id}`));
      p = f().then(async (w) => {
        await Promise.all([w.load((x) => this.reportProgress(x)), this.avatar.load()]);
        return w;
      });
      p.catch(() => this.worlds.delete(id));
      this.worlds.set(id, p);
    }
    return p;
  }

  /**
   * The arrival: the museum front, waiting for the click that unlocks sound (or flying in anyway after a while); then the
   * drone glides up the steps, through the opening doors and the lobby into the gallery and hands over the controls.
   * Once flying, a click or any key skips to the end; a key skips from the start.
   */
  async playIntro(opts: { hold?: boolean; after?: Promise<unknown> } = {}): Promise<void> {
    const museum = this.gallery.museum;
    const start = this.gallery.startPose;
    this.state = 'intro';
    document.body.dataset.state = 'intro';
    this.controls.enabled = false;
    sound.setPlace('plaza');
    museum.setDoors(0);
    museum.setSun(1);
    this.applyPose(introPose(0, start));
    // the opening card (the headset going on) holds the screen first; the wait to enter starts once it has opened
    if (opts.after) await opts.after;
    const removePrompt = showEnterPrompt();
    let skipped = false, flying = false;
    const finish = () => { for (const a of this.anims) a.t = a.dur; };
    const skip = () => { skipped = true; finish(); };
    // the first click ends the wait (and, through the app's unlock, starts the sound); once flying, a click skips
    const onPointer = () => (flying ? skip() : finish());
    window.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', skip);
    // timed in rendered frames, not wall time, so a slow first load still shows the front before flying in
    await this.tween(opts.hold ? 1e9 : INTRO.wait, () => {});
    flying = true;
    removePrompt();
    // the props pop in otherwise: give any still loading a moment before the flight
    if (!skipped) await Promise.race([museum.ready, new Promise((r) => setTimeout(r, 3000))]);
    let creaked = false;
    if (!skipped) {
      await this.tween(INTRO.glide, (k) => {
        const p = introPose(k, start);
        this.applyPose(p);
        const z = p.position[2];
        const open = doorOpen(z);
        museum.setDoors(open);
        if (open > 0 && !creaked) { creaked = true; sound.oneShot('doors'); }
        // the sun fades through the lobby, so the gallery is lit as it always is when you arrive
        museum.setSun(Math.min(1, Math.max(0, (z - MUSEUM.galleryDoorZ) / (MUSEUM.facadeZ - MUSEUM.galleryDoorZ))));
        if (z < MUSEUM.facadeZ) sound.setPlace('gallery');
      });
    }
    window.removeEventListener('pointerdown', onPointer);
    window.removeEventListener('keydown', skip);
    museum.setDoors(1);
    museum.setSun(0);
    sound.setPlace('gallery');
    this.applyPose(start);
    this.controls.setPose(start);
    this.controls.setBounds(this.gallery.bounds);
    this.controls.enabled = true;
    this.dispatch({ type: 'intro-done' });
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

    // the dive: the painting rushes at you as the view widens
    this.warp.show(this.paintingTexture(id), this.paintingRectNdc(id, framed), 1);
    sound.oneShot('warp_in');
    const fov0 = this.camera.fov;
    await this.tween(JUMP.dive, (k) => {
      this.warp.look(warpLook('dive', k));
      this.setFov(fov0 + (95 - fov0) * k * k);
    });

    // the tunnel: at least most of its run, and on for as long as the world is still loading
    let settled = false;
    loading.then(() => { settled = true; }, () => { settled = true; });
    await this.tween(JUMP.warp * 0.7, (k) => this.warp.look(warpLook('warp', 0.7 * k)));
    if (!settled) { this.progress.shown = true; ui.setProgress(this.progress.value); }
    let world: World;
    try {
      world = await loading;
    } catch {
      this.hideProgress();
      this.warp.hide();
      this.setFov(fov0);
      this.dispatch({ type: 'load-failed' });
      ui.showError(() => void this.dismissError());
      return;
    }
    this.hideProgress();
    await this.tween(JUMP.warp * 0.3, (k) => this.warp.look(warpLook('warp', 0.7 + 0.3 * k)));
    // the screen is white now: the one-time cost of drawing the world for the first time is paid here, unseen
    await this.prime(world, true);

    // the fall: out of the white, 16 m above the spot where you land
    sound.setPlace(id);
    this.showWorld(world);
    this.controls.setBounds(world.bounds);
    const spawn = spawnFor(world.startPose, world.bounds);
    const ground = world.bounds.ground ?? 0;
    world.scene.add(this.avatar.root);
    this.controls.follow(this.avatar, spawn.at, ground, spawn.facing);
    this.avatar.root.visible = false;
    const fov = world.startPose.fov;
    await this.tween(JUMP.fall, (k) => {
      this.warp.look(warpLook('fall', k));
      this.applyPose(fallPose(spawn.at, ground, spawn.facing, k, fov));
    });
    this.warp.hide();

    // the landing: a thud, the knees take it, dust
    sound.oneShot('land');
    this.dust.burst(world.scene, spawn.at, ground);
    const eye = fallPose(spawn.at, ground, spawn.facing, 1, fov);
    await this.tween(JUMP.land, (k) => {
      const dip = 0.55 * Math.sin(Math.PI * Math.min(1, k * 1.4)) * (1 - k * 0.5);
      const j = (1 - k) * 0.05;
      this.applyPose({
        ...eye,
        position: [eye.position[0] + (Math.random() - 0.5) * j, eye.position[1] - dip + (Math.random() - 0.5) * j, eye.position[2]],
        target: [eye.target[0], eye.target[1] - dip * 1.3, eye.target[2]],
      });
    });

    // and out of your own eyes: the camera pulls back to find you, rising from the crouch
    this.avatar.root.visible = true;
    void this.avatar.land();
    await this.tweenTo(this.controls.followPoseNow(), JUMP.pull);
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
    // lift off: the tunnel opens around you and flashes
    const framed = this.gallery.framePoseFor(world.id, this.camera.aspect);
    this.warp.show(this.paintingTexture(world.id), this.paintingRectNdc(world.id, framed), -1);
    sound.oneShot('warp_out');
    const from = poseOf(this.camera);
    await this.tween(JUMP.rise, (k) => {
      this.warp.look(warpLook('rise', k));
      const up = 6 * k * k;
      this.applyPose({
        position: [from.position[0], from.position[1] + up, from.position[2]],
        target: [from.target[0], from.target[1] + up + 3 * k, from.target[2]],
        fov: from.fov + (95 - from.fov) * k,
      });
    });

    // back in the gallery: the painting shrinks into its frame
    sound.setPlace('gallery');
    world.scene.remove(this.avatar.root);
    this.avatar.root.visible = true;
    this.showGallery();
    this.applyPose(framed);
    await this.tween(JUMP.unzoom, (k) => this.warp.look(warpLook('unzoom', k)));
    this.warp.hide();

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
    this.composerFor(w);
  }

  /** The world's post-processing chain, built once; null when it draws straight to the screen. */
  private composerFor(w: World): EffectComposer | null {
    if (this.composers.has(w.id)) return this.composers.get(w.id)!;
    const passes = w.passes(this.renderer, this.camera);
    if (!passes.length) return null;
    const c = new EffectComposer(this.renderer);
    c.addPass(new RenderPass(w.scene, this.camera));
    for (const p of passes) c.addPass(p);
    c.addPass(new OutputPass());
    this.composers.set(w.id, c);
    return c;
  }

  /**
   * Before the jump shows a world: build its post-processing chain and compile its shaders (linking runs on the
   * driver's worker threads, so the tunnel keeps moving), and the jump overlay's in the world's tone mapping.
   * The variants actually drawn are finished by prime(), on the white flash.
   */
  private async warmUp(w: World): Promise<void> {
    const r = this.renderer;
    this.composerFor(w);
    const tone = r.toneMapping;
    const scene = r.compileAsync(w.scene, this.camera);
    r.toneMapping = w.toneMapping ?? this.galleryToneMapping;
    const overlay = r.compileAsync(this.warp.scene, this.warp.camera);
    r.toneMapping = tone;
    await Promise.all([scene, overlay]);
  }

  private primed = new Set<WorldId>();
  /** Worlds that open with no wait: loaded, compiled and drawn once. */
  get prepared(): WorldId[] { return [...this.primed]; }

  /** Off for the demo recorder, which readies every world itself before its first frame. */
  backgroundPrep = true;
  private still = new Stillness(0.5);
  private bgLoading = false;
  private bgFailed = new Set<WorldId>();
  private bgJob: { w: World; queue: THREE.Object3D[]; i: number } | null = null;

  /**
   * While the view holds still in the gallery, get the worlds ready a little at a time, so that clicking a painting
   * opens its world with no wait. Never on the museum front or during the flight in: people cross the plaza and the
   * camera glides, so a pause there would show, in the first seconds anyone sees. A world downloads first; then each
   * frame draws only its next few objects, off screen, and stops as soon as one needs a new shader or texture. Most
   * steps take a few milliseconds; a big shader can hold one frame for up to two seconds on a weak GPU, which a still
   * view mostly hides. The painting nearest the middle of the view goes first.
   */
  private prepInBackground(dt: number): void {
    const still = this.still.update(this.camera, dt);
    if (!this.backgroundPrep || !still || this.state !== 'gallery') return;
    const job = this.bgJob;
    if (job) {
      if (this.primed.has(job.w.id)) { this.bgJob = null; return; }
      this.prepSome(job);
      return;
    }
    if (this.bgLoading) return;
    const id = this.nextToPrepare();
    if (!id) return;
    this.bgLoading = true;
    this.loadWorld(id).then(
      (w) => { this.bgJob = { w, queue: drawables(w.scene), i: 0 }; },
      () => { this.bgFailed.add(id); },
    ).finally(() => { this.bgLoading = false; });
  }

  private nextToPrepare(): WorldId | null {
    const ahead = this.camera.getWorldDirection(new THREE.Vector3());
    let best: WorldId | null = null, bestDot = -Infinity;
    for (const id of this.factories.keys()) {
      if (this.primed.has(id) || this.bgFailed.has(id)) continue;
      const m = this.gallery.paintingMeshes[id];
      const to = m ? m.getWorldPosition(new THREE.Vector3()).sub(this.camera.position).normalize() : ahead;
      const dot = to.dot(ahead);
      if (dot > bestDot) { bestDot = dot; best = id; }
    }
    return best;
  }

  private prepSome(job: { w: World; queue: THREE.Object3D[]; i: number }): void {
    const r = this.renderer;
    const composer = this.composerFor(job.w);
    const programs = () => (r.info.programs?.length ?? 0);
    const p0 = programs(), t0 = r.info.memory.textures, start = performance.now();
    const target = r.getRenderTarget();
    const shown = job.queue.map((o) => o.visible);
    for (const o of job.queue) o.visible = false;
    r.setRenderTarget(composer ? composer.readBuffer : null);
    while (job.i < job.queue.length) {
      const o = job.queue[job.i++];
      // this object alone (its parents too, if they are drawn themselves), uncullable, into the world's own target
      const lit: THREE.Object3D[] = [];
      for (let p: THREE.Object3D | null = o; p && p !== job.w.scene; p = p.parent) if (!p.visible) { p.visible = true; lit.push(p); }
      const culled = o.frustumCulled;
      o.frustumCulled = false;
      r.render(job.w.scene, this.camera);
      o.frustumCulled = culled;
      for (const p of lit) p.visible = false;
      if (programs() > p0 || r.info.memory.textures > t0 || performance.now() - start > 6) break;
    }
    job.queue.forEach((o, k) => { o.visible = shown[k]; });
    r.setRenderTarget(target);
    if (job.i < job.queue.length || !composer) {
      if (!composer && job.i >= job.queue.length) { this.primed.add(job.w.id); this.bgJob = null; }
      return;
    }
    // everything has been drawn once: the whole world through its passes (the gallery's frame then draws over it),
    // and the jump's overlay in the world's tone mapping and the gallery's
    this.drawOnce(job.w, composer);
    const tone = r.toneMapping;
    r.toneMapping = job.w.toneMapping ?? this.galleryToneMapping;
    this.warp.prepare(r);
    r.toneMapping = this.galleryToneMapping;
    this.warp.prepare(r);
    r.toneMapping = tone;
    this.primed.add(job.w.id);
    this.bgJob = null;
  }

  /**
   * One hidden frame of the world with nothing culled, then a wait until the GPU has finished it. ANGLE on Direct3D
   * builds more of a program the first time each object is drawn (per vertex layout and target), on the GPU's main
   * thread, which stalls every frame for seconds on a first visit. Called while the jump's flash holds the screen
   * white, so the pause is invisible and the fall that follows draws only what is already built.
   */
  private async prime(w: World, label = false): Promise<void> {
    if (this.primed.has(w.id)) return;
    this.primed.add(w.id);
    const composer = this.composerFor(w);
    if (!composer) return;
    if (label) {
      ui.showSettling(true);
      // let the line reach the screen: the page cannot repaint until the GPU is through
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }
    await this.warmUp(w);
    this.drawOnce(w, composer);
    await gpuIdle(this.renderer, 10);
    if (label) ui.showSettling(false);
  }

  /**
   * Draw the world once, everything in it and nothing culled, with the avatar, a hotspot marker and the landing dust,
   * through its post-processing to the screen (the screen needs its own variants). Whoever calls this draws over it
   * before the frame is shown: the jump's white flash, or the gallery's own frame.
   */
  private drawOnce(w: World, composer: EffectComposer): void {
    const r = this.renderer;
    const cam = this.camera;
    const avatar = this.avatar.root;
    const home = avatar.parent;
    const shown = avatar.visible;
    const tone = r.toneMapping;
    const target = r.getRenderTarget();
    const pos = cam.position.clone();
    const quat = cam.quaternion.clone();
    const fov = cam.fov;
    const marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: markerTexture(), transparent: true, depthWrite: false, depthTest: false }));
    const dust = this.dust.root;
    const dustShown = dust.visible;
    w.scene.add(avatar, marker, dust);
    avatar.visible = true;
    dust.visible = true;
    r.toneMapping = w.toneMapping ?? this.galleryToneMapping;
    cam.position.fromArray(w.startPose.position);
    cam.lookAt(new THREE.Vector3().fromArray(w.startPose.target));
    cam.fov = w.startPose.fov;
    cam.updateProjectionMatrix();
    const culled: THREE.Object3D[] = [];
    w.scene.traverse((o) => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    // to the screen as well, like a real frame (the backbuffer needs its own variants), then the white flash over it
    composer.render(0);
    this.warp.render(r);
    for (const o of culled) o.frustumCulled = true;
    cam.position.copy(pos);
    cam.quaternion.copy(quat);
    cam.fov = fov;
    cam.updateProjectionMatrix();
    r.setRenderTarget(target);
    r.toneMapping = tone;
    w.scene.remove(marker, dust);
    if (home) home.add(avatar); else w.scene.remove(avatar);
    avatar.visible = shown;
    dust.visible = dustShown;
    // the marker's picture is shared with the hotspots, which still need it
    marker.material.dispose();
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

  private reportProgress(x: number): void {
    this.progress.value = x;
    if (this.progress.shown) ui.setProgress(x);
  }

  private hideProgress(): void {
    this.progress = { shown: false, value: 0 };
    ui.setProgress(null);
  }

  private setFov(f: number): void {
    this.camera.fov = f;
    this.camera.updateProjectionMatrix();
  }

  /** The painting's own loaded texture from the gallery wall, so the warp never waits on a download. */
  private paintingTexture(id: WorldId): THREE.Texture | string {
    const m = this.gallery.paintingMeshes[id]?.material as THREE.MeshStandardMaterial | undefined;
    return m?.map ?? url(WORLD_INFO[id].painting);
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
    this.prepInBackground(dt);
    for (const a of [...this.anims]) {
      a.t = Math.min(a.dur, a.t + dt);
      a.step(a.dur > 0 ? a.t / a.dur : 1);
      if (a.t >= a.dur) { this.anims.splice(this.anims.indexOf(a), 1); a.resolve(); }
    }
    this.warp.update(dt);
    if (this.active === 'world' && this.current) {
      this.avatar.update(dt);
      this.dust.update(dt);
      this.current.update(dt, t);
      this.hotspots.update(t);
      const c = this.composers.get(this.current.id);
      if (c) c.render(dt); else this.renderer.render(this.current.scene, this.camera);
    } else {
      this.gallery.update(dt, t);
      this.renderer.render(this.gallery.scene, this.camera);
    }
    this.warp.render(this.renderer);
  }

  /** Render once without advancing time (for pixel reads in tests). */
  renderNow(): void {
    if (this.active === 'world' && this.current) {
      const c = this.composers.get(this.current.id);
      if (c) c.render(0); else this.renderer.render(this.current.scene, this.camera);
    } else this.renderer.render(this.gallery.scene, this.camera);
  }
}

/** Resolves once the GPU has finished everything submitted so far (or after `maxSeconds`), without blocking. */
function gpuIdle(renderer: THREE.WebGLRenderer, maxSeconds: number): Promise<void> {
  const gl = renderer.getContext();
  if (!(gl instanceof WebGL2RenderingContext)) return Promise.resolve();
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!sync) return Promise.resolve();
  gl.flush();
  const t0 = performance.now();
  return new Promise((resolve) => {
    const poll = () => {
      if (gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.SIGNALED || performance.now() - t0 > maxSeconds * 1000) {
        gl.deleteSync(sync);
        resolve();
      } else setTimeout(poll, 16);
    };
    poll();
  });
}
