import * as THREE from 'three';
import { Gallery } from './gallery/Gallery';
import { Controls } from './core/Controls';
import { SceneManager } from './core/SceneManager';
import { addQualityToggle, addSoundToggle, showIntro } from './ui/overlay';
import { openHeadset, removeHeadset, showHeadsetBadge } from './ui/headset';
import { sound } from './core/Sound';
import { Avatar } from './core/Avatar';
import { addBehindButton } from './gallery/BehindTheFrame';
import { WORLD_IDS } from './content/worlds';
import { createStubWorld } from './worlds/stub/StubWorld';
import type { World, WorldId } from './core/types';
import { pickQuality, quality, rendererName } from './core/quality';
import { ResolutionGovernor } from './core/governor';

const params = new URLSearchParams(location.search);
const container = document.getElementById('app')!;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const fx = params.get('fx');
Object.assign(quality, pickQuality({
  dpr: window.devicePixelRatio,
  renderer: rendererName(renderer.getContext()),
  deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
  hardwareConcurrency: navigator.hardwareConcurrency,
  override: fx === 'full' || fx === 'cheap' ? fx : null,
}));
renderer.setPixelRatio(quality.pixelRatio);
// only Seurat's sunlit island casts shadows; software GL skips them
renderer.shadowMap.enabled = quality.postFx === 'full';
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setSize(window.innerWidth, window.innerHeight);
container.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.05, 2000);
const gallery = new Gallery(renderer);
const controls = new Controls(camera, renderer.domElement);
controls.setPose(gallery.startPose);
controls.setBounds(gallery.bounds);
controls.enabled = true;
const avatar = new Avatar();
const manager = new SceneManager(renderer, camera, gallery, controls, avatar);

/** Real worlds are added by their own tasks; until then (or with ?stub) every painting opens a stub world. */
const realWorlds: Partial<Record<WorldId, () => Promise<World>>> = {
  vangogh: () => import('./worlds/vangogh/VanGoghWorld').then((m) => m.createVanGoghWorld()),
  hokusai: () => import('./worlds/hokusai/HokusaiWorld').then((m) => m.createHokusaiWorld()),
  seurat: () => import('./worlds/seurat/SeuratWorld').then((m) => m.createSeuratWorld()),
};
const stub = params.get('stub');
const demoMode = params.get('demo') === '1';
// the recorder readies every world itself; a stub world fails on purpose in tests and must stay unloaded until clicked
manager.backgroundPrep = !demoMode && stub !== 'fail' && params.get('prep') !== '0';
for (const id of WORLD_IDS) {
  const real = realWorlds[id];
  manager.register(id, stub || !real ? async () => createStubWorld(id, stub === 'fail') : real);
}
addQualityToggle(quality.postFx);
addSoundToggle(sound);
// the picture of the museum front (index.html) holds the screen until the live museum has been drawn, statues and all
const poster = document.getElementById('poster');
// the props arrive a moment after the first frame (or give up 3 s after it); two frames after they do, the screen shows them
let frameDrawn!: () => void;
const firstFrame = new Promise<void>((r) => { frameDrawn = r; });
const museumShown = firstFrame
  .then(() => Promise.race([gallery.museum.ready, new Promise((r) => setTimeout(r, 3000))]))
  .then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const dropPoster = (): void => {
  if (!poster?.isConnected) return;
  poster.classList.add('gone');
  setTimeout(() => poster.remove(), 700);
};
// the museum arrival, then the title card; ?intro=0 starts straight in the gallery (?hold=1 keeps the front until clicked)
if (params.get('intro') === '0') {
  poster?.remove();
  removeHeadset();
  showHeadsetBadge();
  gallery.museum.setDoors(1);
  sound.setPlace('gallery');
  showIntro();
} else {
  // the demo recorder films the live scene from its first frame
  if (demoMode) { poster?.remove(); removeHeadset(); showHeadsetBadge(); }
  // "put on the headset": the card stays up long enough to read, and until the museum behind it is ready to show
  const opened = openHeadset({ ready: museumShown, minMs: 2600 });
  void manager.playIntro({ hold: params.has('hold'), after: opened }).then(showIntro);
  // a click to enter shows the live flight straight away, statues and lamps or not: a picture that ignores the click
  // would look frozen
  // (a click on the opening card only opens the lenses, onto the picture if the museum is not ready yet)
  const onFirstInput = (): void => { if (document.body.dataset.appReady && !document.getElementById('headset')) dropPoster(); };
  window.addEventListener('pointerdown', onFirstInput, { capture: true });
  window.addEventListener('keydown', onFirstInput, { capture: true });
  void museumShown.then(dropPoster);
}
// audio may only start after a gesture: the first click or key unlocks it
for (const ev of ['pointerdown', 'keydown'] as const) window.addEventListener(ev, () => sound.unlock(), { capture: true });
document.addEventListener('visibilitychange', () => sound.setHidden(document.hidden));
addBehindButton(() => (manager.state === 'world' ? manager.current?.id ?? null : null));

// Click (not drag): paintings in the gallery, hotspots inside a world.
const ndc = new THREE.Vector2();
const raycaster = new THREE.Raycaster();
// a click counts only where it was pressed: a press that skips the arrival must not open the painting it is released on
let pressedIn: string | null = null;
renderer.domElement.addEventListener('pointerdown', () => { pressedIn = manager.state; }, { capture: true });
renderer.domElement.addEventListener('click', (e) => {
  if (controls.dragged || pressedIn !== manager.state) return;
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  if (manager.state === 'gallery') {
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(Object.values(gallery.paintingMeshes), false)[0];
    if (hit) void manager.enter(hit.object.userData.worldId as WorldId);
  } else if (manager.state === 'world') {
    const h = manager.hotspots.pick(ndc, camera);
    if (h) void manager.hotspots.activate(h);
  }
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.buttons) return;
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  let over = false;
  if (manager.state === 'gallery') {
    raycaster.setFromCamera(ndc, camera);
    over = raycaster.intersectObjects(Object.values(gallery.paintingMeshes), false).length > 0;
  } else if (manager.state === 'world') over = manager.hotspots.pick(ndc, camera) !== null;
  renderer.domElement.style.cursor = over ? 'pointer' : '';
});

const toScreen = (v: THREE.Vector3) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * window.innerWidth, y: ((1 - p.y) / 2) * window.innerHeight };
};

(window as unknown as { __ttf: unknown }).__ttf = {
  state: () => manager.state,
  enter: (id: WorldId) => manager.enter(id),
  exit: () => manager.exit(),
  debug: {
    paintings: () => WORLD_IDS.map((id) => ({ id, loaded: gallery.loaded[id] })),
    /** RGBA at the centre of the frame, averaged over a size×size patch (dotted worlds need a patch). */
    centerPixel: (size = 1) => {
      manager.renderNow();
      const gl = renderer.getContext();
      const px = new Uint8Array(4 * size * size);
      gl.readPixels((gl.drawingBufferWidth - size) >> 1, (gl.drawingBufferHeight - size) >> 1, size, size, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const sum = [0, 0, 0, 0];
      for (let i = 0; i < px.length; i++) sum[i & 3] += px[i];
      return sum.map((v) => Math.round(v / (size * size)));
    },
    screenPos: (id: WorldId) => toScreen(gallery.paintingMeshes[id].getWorldPosition(new THREE.Vector3())),
    hotspotScreenPos: (id: string) => {
      const m = manager.hotspots.markerOf(id);
      return m ? toScreen(m.getWorldPosition(new THREE.Vector3())) : null;
    },
    entries: () => manager.entries,
    cameraXZ: () => ({ x: camera.position.x, z: camera.position.z }),
    avatarXZ: () => ({ x: avatar.root.position.x, z: avatar.root.position.z }),
    avatar: () => {
      const b = new THREE.Box3().setFromObject(avatar.root, true);
      return { source: avatar.source, mode: controls.mode, inScene: avatar.root.parent !== null, feet: b.min.y, head: b.max.y, rootY: avatar.root.position.y };
    },
    /** Point the camera (for screenshots and checks); fov defaults to the current one. */
    pose: (position: [number, number, number], target: [number, number, number], fov = camera.fov) => controls.setPose({ position, target, fov }),
    bounds: () => manager.current?.bounds ?? null,
    prepared: () => manager.prepared,
    /** What the GPU holds: shader programs (by kind), textures and their sizes (for load-time work). */
    gpuInfo: () => {
      const progs = (renderer.info.programs ?? []) as unknown as { name: string; cacheKey: string }[];
      const kinds: Record<string, number> = {};
      for (const p of progs) kinds[p.name] = (kinds[p.name] ?? 0) + 1;
      const mats: Record<string, number> = {};
      const root = manager.current?.scene ?? gallery.scene;
      root.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (!m || Array.isArray(m)) return;
        const k = [m.type, (o as THREE.SkinnedMesh).isSkinnedMesh ? 'skin' : '', m.map ? 'map' : '', m.normalMap ? 'nrm' : '', m.roughnessMap ? 'rgh' : '', m.metalnessMap ? 'mtl' : '', m.emissiveMap ? 'emi' : '', m.aoMap ? 'ao' : '', m.vertexColors ? 'vc' : '', m.transparent ? 'tr' : '', m.alphaTest > 0 ? 'at' : '', m.side === 2 ? 'ds' : '', m.onBeforeCompile.toString().length > 30 ? 'obc' : '', (m as unknown as { isShaderMaterial?: boolean }).isShaderMaterial ? 'shader' : ''].filter(Boolean).join('+');
        mats[k] = (mats[k] ?? 0) + 1;
      });
      return { programs: progs.length, kinds, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, mats };
    },
    quality: () => ({ ...quality, current: renderer.getPixelRatio() }),
    /** World-specific hooks, e.g. world('clip', 'walker1'). */
    world: (name: string, ...args: unknown[]) => (manager.current?.debug?.[name] as ((...a: unknown[]) => unknown) | undefined)?.(...args),
  },
};

function resize(): void {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  manager.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);

/** One frame of everything: input, sound, transitions, the scene. */
function step(dt: number, t: number): void {
  controls.update(dt);
  sound.setWalking(controls.moving);
  sound.update(dt);
  manager.update(dt, t);
}

if (demoMode) {
  // ?demo=1: no display loop; the recorder steps fixed frames (src/demo/Demo.ts)
  void import('./demo/Demo').then(({ createDemo }) => {
    (window as unknown as { __ttf: Record<string, unknown> }).__ttf.demo = createDemo({
      step,
      canvas: renderer.domElement,
      enter: (id) => manager.enter(id),
      exit: () => manager.exit(),
      activateHotspot: (id) => {
        const def = manager.hotspots.defs.find((d) => d.id === id);
        if (def) void manager.hotspots.activate(def);
      },
      sound,
      ready: async () => {
        while (!WORLD_IDS.every((id) => gallery.loaded[id])) await new Promise((r) => setTimeout(r, 100));
        await gallery.museum.ready;
        for (const id of WORLD_IDS) await manager.preload(id);
      },
    });
    step(0, 0);
    document.body.dataset.appReady = '1'; frameDrawn();
  });
} else {
  const timer = new THREE.Timer();
  timer.connect(document); // a hidden tab does not count as one giant frame
  const governor = new ResolutionGovernor(quality.pixelRatio, Math.min(0.6, quality.pixelRatio));
  let first = true;
  renderer.setAnimationLoop((now) => {
    timer.update(now);
    const raw = timer.getDelta();
    const dt = Math.min(raw, 0.25); // allow big steps so slow GPUs do not play transitions in slow motion
    const ratio = governor.sample(raw * 1000);
    if (ratio !== null) {
      renderer.setPixelRatio(ratio);
      manager.setPixelRatio(ratio);
    }
    step(dt, timer.getElapsed());
    if (first) { first = false; document.body.dataset.appReady = '1'; frameDrawn(); }
  });
}
