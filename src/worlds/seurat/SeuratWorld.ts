import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { HotspotDef, Vec3, World } from '../../core/types';
import { loadAll, loadManifest } from '../../core/assets';
import { Character } from '../../core/Character';
import { fitToHeight, fitToLength, measure } from '../../core/fit';
import { matte } from '../../core/matte';
import { quality } from '../../core/quality';
import { createPointillismPass } from '../../post/pointillism';

/** Every V2Fun model this world places. */
export const SEURAT_ASSETS = ['tree1', 'tree2', 'parasol_lady', 'tophat_man', 'fisher', 'girl', 'dog', 'monkey', 'sailboat'] as const;
type Asset = (typeof SEURAT_ASSETS)[number];

/** The island's bank runs along z at this x; the Seine lies to the left of it. */
const BANK_X = -8;
const FAR_BANK_X = -78;
const WATER_Y = -0.35;

/** The couple's afternoon loop (closed), starting large on the right of the first view. */
const STROLL: Vec3[] = [[3.2, 0, 0.5], [-2, 0, -3.5], [-3, 0, -12], [2.5, 0, -17], [6.5, 0, -9], [5, 0, -3], [3.2, 0, 0.5]];

/** Trees: x, z, height, which model. */
const TREES: [number, number, number, 1 | 2][] = [
  [-5.5, -6, 15, 1], [8, -2, 16, 2], [11, -12, 14, 1], [7, -24, 15, 2], [15, -28, 13, 1], [-2.5, -24, 14, 2],
  [19, -9, 15, 2], [3, -40, 13, 1], [-4.5, -45, 12, 2], [12, -48, 14, 1], [24, -38, 15, 1], [-1, -70, 13, 2], [16, -70, 14, 1],
];

const srgb = (hex: string) => new THREE.Color(hex);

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

function createSky(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
      void main() {
        float el = normalize(vDir).y;
        vec3 col = mix(lin(vec3(0.94, 0.93, 0.86)), lin(vec3(0.72, 0.82, 0.93)), smoothstep(0.0, 0.5, el));
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), mat);
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  dome.name = 'sky';
  return dome;
}

/** The lawn: patches of sunlit yellow-green and cooler green, painted into the vertex colours. */
function createLawn(): THREE.Mesh {
  const W = 130, L = 240;
  const geo = new THREE.PlaneGeometry(W, L, 130, 240);
  geo.rotateX(-Math.PI / 2);
  geo.translate(BANK_X + W / 2, 0, -L / 2 + 30);
  const pos = geo.getAttribute('position');
  const colours = new Float32Array(pos.count * 3);
  const a = srgb('#8dae25'), b = srgb('#c4c63c'), c = srgb('#5c9c32'), tmp = new THREE.Color();
  const n = (x: number, z: number) => Math.sin(x * 0.31 + Math.sin(z * 0.17) * 2) * 0.5 + Math.sin(z * 0.23 + x * 0.11) * 0.5;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const v = n(x, z) * 0.5 + 0.5;
    tmp.copy(a).lerp(b, THREE.MathUtils.smoothstep(v, 0.45, 0.8)).lerp(c, THREE.MathUtils.smoothstep(1 - v, 0.7, 0.95) * 0.6);
    // the strip along the water is paler and sandier
    tmp.lerp(srgb('#c9c27a'), THREE.MathUtils.smoothstep(x, BANK_X + 1.6, BANK_X) * 0.7);
    tmp.toArray(colours, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const lawn = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  lawn.receiveShadow = true;
  lawn.name = 'lawn';
  // the low bank down to the water
  const bank = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.6), new THREE.MeshLambertMaterial({ color: '#cfc79a' }));
  bank.rotation.y = -Math.PI / 2;
  bank.position.set(BANK_X, WATER_Y / 2, -L / 2 + 30);
  lawn.add(bank);
  return lawn;
}

/** The Seine: lilac-blue with pale horizontal glints, darker under the far bank. */
function createWater(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(BANK_X - FAR_BANK_X + 10, 400);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vW;
      vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
      void main() {
        float r = sin(vW.z * 0.9 + sin(vW.x * 0.35 + uTime * 0.4) * 1.5) * sin(vW.x * 0.12 + uTime * 0.2);
        vec3 col = lin(vec3(0.58, 0.64, 0.84));
        col = mix(col, lin(vec3(0.86, 0.88, 0.94)), smoothstep(0.55, 0.9, r));
        col = mix(col, lin(vec3(0.44, 0.5, 0.74)), smoothstep(-0.55, -0.9, r) * 0.6);
        // the far bank's trees reflected
        col = mix(col, lin(vec3(0.36, 0.5, 0.42)), smoothstep(${(FAR_BANK_X + 14).toFixed(1)}, ${(FAR_BANK_X + 3).toFixed(1)}, vW.x) * 0.55);
        // haze with distance
        col = mix(col, lin(vec3(0.86, 0.87, 0.84)), smoothstep(60.0, 260.0, length(vW.xz - cameraPosition.xz)) * 0.7);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const water = new THREE.Mesh(geo, mat);
  water.position.set((BANK_X + FAR_BANK_X) / 2 - 2, WATER_Y, -100);
  water.name = 'water';
  return water;
}

/** The far bank: a pale wall, villas and a factory tower among trees, flattened by distance. */
function createFarBank(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'far-bank';
  const wall = new THREE.Mesh(new THREE.BoxGeometry(8, 1.2, 400), new THREE.MeshLambertMaterial({ color: '#d8d1b4' }));
  wall.position.set(FAR_BANK_X - 4, WATER_Y + 0.6, -100);
  g.add(wall);
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const leaf = new THREE.MeshLambertMaterial({ color: '#4f7a3e' });
  const stone = new THREE.MeshLambertMaterial({ color: '#e6e2d4' });
  const roof = new THREE.MeshLambertMaterial({ color: '#9a8f86' });
  const ball = new THREE.IcosahedronGeometry(1, 1);
  for (let z = 20; z > -300; z -= 7 + rnd() * 9) {
    const t = new THREE.Mesh(ball, leaf);
    const r = 3 + rnd() * 4;
    t.scale.set(r, r * (1.1 + rnd() * 0.5), r);
    t.position.set(FAR_BANK_X - 6 - rnd() * 10, r * 0.9, z);
    g.add(t);
    if (rnd() < 0.35) {
      const h = 5 + rnd() * 6;
      const house = new THREE.Mesh(new THREE.BoxGeometry(6, h, 8 + rnd() * 8), stone);
      house.position.set(FAR_BANK_X - 9 - rnd() * 6, h / 2, z - 3);
      const top = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.8, house.geometry.parameters.depth + 0.4), roof);
      top.position.set(house.position.x, h + 0.4, house.position.z);
      g.add(house, top);
    }
  }
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 22, 12), stone);
  tower.position.set(FAR_BANK_X - 12, 11, -150);
  g.add(tower);
  return g;
}

interface Drifter { obj: THREE.Object3D; z0: number; range: number; speed: number; phase: number }

/**
 * A Sunday on La Grande Jatte — 1884 (1884–86): a summer afternoon on an island in the Seine, the
 * river on the left, long shadows on the lawn, a couple strolling with a monkey on a leash.
 */
export function createSeuratWorld(): World {
  const lite = quality.postFx === 'cheap';
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#dcdccf', 45, 280);
  scene.add(createSky(), createLawn(), createWater(), createFarBank());

  // a low afternoon sun from across the river throws the shadows to the right and towards you
  const sun = new THREE.DirectionalLight('#fff1d2', 3.1);
  sun.position.set(-40, 26, -38);
  sun.target.position.set(6, 0, -14);
  sun.castShadow = !lite;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 160 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target, new THREE.HemisphereLight('#b9cdf2', '#4f7a30', 0.95));

  const people: Record<string, Character> = {};
  const drifters: Drifter[] = [];
  let dog: THREE.Object3D | null = null;
  let monkey: THREE.Object3D | null = null;

  const lawnSpot = new THREE.Mesh(new THREE.BoxGeometry(3, 0.6, 3), new THREE.MeshBasicMaterial());
  lawnSpot.visible = false;
  lawnSpot.position.set(-4, 0.3, -9);
  scene.add(lawnSpot);
  const monkeySpot = new THREE.Group();
  const coupleSpot = new THREE.Group();
  const girlSpot = new THREE.Group();
  const fisherSpot = new THREE.Group();
  scene.add(monkeySpot, coupleSpot, girlSpot, fisherSpot);

  const hotspots: HotspotDef[] = [
    {
      id: 'pointillism',
      kind: 'note',
      title: 'Painted in dots',
      body: 'Seurat worked on this nearly ten-foot canvas from 1884 to 1886, after dozens of sketches made on the island. Close up, every figure dissolves into dots and dashes of colour laid side by side, complementary colours next to each other, and the eye mixes them from a distance. Look at the grass here: orange and violet dots hide among the greens.',
      object: lawnSpot,
      markerScale: 0.6,
    },
    {
      id: 'monkey',
      kind: 'note',
      title: 'The monkey on a leash',
      body: 'Seurat returned to the canvas two years after he started it, sharpening silhouettes and adding figures. The monkey was one of those additions, yet it now seems as if the picture was always built around it.',
      object: monkeySpot,
      markerScale: 0.35,
    },
    {
      id: 'couple',
      kind: 'react',
      title: 'The strolling couple',
      object: coupleSpot,
      onActivate: async () => {
        await Promise.all(['tophat_man', 'parasol_lady'].map((n) => people[n]?.react('wave', 'stroll')));
      },
    },
    {
      id: 'girl',
      kind: 'react',
      title: 'The girl in white',
      object: girlSpot,
      onActivate: async () => { await people.girl?.react('wave', 'skip'); },
    },
    {
      id: 'fisher',
      kind: 'react',
      title: 'The angler',
      object: fisherSpot,
      // the angler has no wave: she straightens up from the line for a moment, then fishes on
      onActivate: async () => { await people.fisher?.react('idle', 'fish'); },
    },
  ];

  function person(g: GLTF | undefined, name: string, clip: string, height: number): Character | null {
    if (!g) return null;
    const c = Character.fromGLTF(g);
    matte(c.root, 0.22);
    c.root.traverse((o) => { o.castShadow = !lite; });
    c.play(clip, { fade: 0 });
    c.update(0.01);
    const b = measure(c.root);
    c.root.children[0].position.y -= b.min.y;
    const h = b.max.y - b.min.y;
    if (h > 0.2) c.root.scale.setScalar(height / h);
    people[name] = c;
    scene.add(c.root);
    return c;
  }

  /** A hotspot anchor box that follows a character. */
  function anchorOn(spot: THREE.Group, target: THREE.Object3D, size: [number, number, number]): void {
    const box = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial());
    box.visible = false;
    box.position.y = size[1] / 2;
    spot.add(box);
    spot.userData.follow = target;
  }

  function place(g: Map<Asset, GLTF>): void {
    for (const [i, [x, z, h, kind]] of TREES.entries()) {
      const src = g.get(kind === 1 ? 'tree1' : 'tree2');
      if (!src) continue;
      const tree = fitToHeight(src.scene.clone(), h);
      // seen against the sun, so lift the leaves a little: Seurat's canopies are green, not black
      matte(tree, 0.34);
      tree.traverse((o) => { o.castShadow = !lite; });
      tree.position.set(x, 0, z);
      tree.rotation.y = i * 2.4;
      scene.add(tree);
    }

    const man = person(g.get('tophat_man'), 'tophat_man', 'stroll', 1.78);
    const lady = person(g.get('parasol_lady'), 'parasol_lady', 'stroll', 1.68);
    const manSpeed = 0.5;
    man?.followPath(STROLL, manSpeed, true);
    const ladyPath = besidePath(STROLL, 0.75);
    lady?.followPath(ladyPath, manSpeed * (pathLength(ladyPath) / pathLength(STROLL)), true);
    if (man) anchorOn(coupleSpot, man.root, [1.6, 1.9, 1.6]);

    const girl = person(g.get('girl'), 'girl', 'skip', 1.12);
    girl?.followPath([[-4, 0, -18], [-2.5, 0, -22], [-1, 0, -27]], 1.3, true);
    if (girl) anchorOn(girlSpot, girl.root, [0.8, 1.2, 0.8]);

    const fisher = person(g.get('fisher'), 'fisher', 'fish', 1.66);
    if (fisher) {
      fisher.root.position.set(BANK_X + 0.7, 0, -7);
      fisher.root.rotation.y = -Math.PI / 2;
      anchorOn(fisherSpot, fisher.root, [0.9, 1.8, 0.9]);
    }

    const dogSrc = g.get('dog');
    if (dogSrc) {
      const d = fitToLength(dogSrc.scene.clone(), 0.95);
      matte(d, 0.15);
      d.traverse((o) => { o.castShadow = !lite; });
      dog = new THREE.Group();
      dog.add(d);
      dog.position.set(-1.4, 0, -2.2);
      scene.add(dog);
    }
    const monkeySrc = g.get('monkey');
    if (monkeySrc) {
      const m = fitToHeight(monkeySrc.scene.clone(), 0.5);
      matte(m, 0.25);
      m.traverse((o) => { o.castShadow = !lite; });
      monkey = new THREE.Group();
      monkey.add(m);
      scene.add(monkey);
      anchorOn(monkeySpot, monkey, [0.6, 0.6, 0.6]);
    }

    const boatSrc = g.get('sailboat');
    if (boatSrc) {
      for (const [x, z, h] of [[-34, -26, 6.5], [-52, -70, 7], [-28, -115, 6]] as const) {
        const b = fitToHeight(boatSrc.scene.clone(), h);
        matte(b, 0.35);
        b.position.set(x, WATER_Y, z);
        b.rotation.y = Math.PI / 2;
        scene.add(b);
        drifters.push({ obj: b, z0: z, range: 6, speed: 0.04, phase: x });
      }
    }
  }

  let pass: ReturnType<typeof createPointillismPass> | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  let viewer: THREE.Camera | null = null;
  const bounds = { center: [0.6, 1.5] as [number, number], radius: 8, eyeHeight: 1.6 };
  const tmp = new THREE.Vector3();

  return {
    id: 'seurat',
    scene,
    startPose: { position: [0.8, 1.6, 4.5], target: [-1.5, 1.5, -12], fov: 55 },
    bounds,
    hotspots,
    toneMapping: THREE.NeutralToneMapping,
    async load(onProgress) {
      const manifest = await loadManifest();
      const entries = SEURAT_ASSETS.flatMap((name) => {
        const e = manifest.seurat?.[name];
        return e ? [[name, e.url] as const] : [];
      });
      const gltfs = await loadAll(entries.map(([, u]) => u), onProgress);
      place(new Map(entries.map(([name], i) => [name, gltfs[i]])));
    },
    update(dt, t) {
      for (const c of Object.values(people)) c.update(dt);
      for (const spot of [coupleSpot, girlSpot, fisherSpot, monkeySpot]) {
        const f = spot.userData.follow as THREE.Object3D | undefined;
        if (f) spot.position.copy(f.getWorldPosition(tmp));
      }
      const lady = people.parasol_lady;
      if (monkey && lady) {
        // trotting ahead of the lady on its leash, in little hops
        const yaw = lady.root.rotation.y;
        const fx = Math.sin(yaw), fz = Math.cos(yaw);
        monkey.position.set(lady.root.position.x + fx * 1.0 + fz * 0.35, Math.abs(Math.sin(t * 5.5)) * 0.08, lady.root.position.z + fz * 1.0 - fx * 0.35);
        monkey.rotation.y = yaw;
      }
      if (dog) {
        // sniffing the grass: nose down, a slow nodding, a few steps back and forth
        dog.rotation.y = 0.6 + Math.sin(t * 0.25) * 0.5;
        dog.rotation.x = 0.12 + Math.sin(t * 2.3) * 0.05;
        dog.position.x = -1.4 + Math.sin(t * 0.25) * 0.4;
      }
      for (const d of drifters) {
        d.obj.position.z = d.z0 + Math.sin(t * d.speed + d.phase) * d.range;
        d.obj.rotation.z = Math.sin(t * 0.8 + d.phase) * 0.03;
      }
      (scene.getObjectByName('water') as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>).material.uniforms.uTime.value = t;
      if (pass) {
        if (renderer) pass.uniforms.pixelRatio.value = renderer.getPixelRatio();
        if (viewer) {
          const d = Math.hypot(viewer.position.x - bounds.center[0], viewer.position.z - bounds.center[1]) / bounds.radius;
          pass.uniforms.edge.value = THREE.MathUtils.smoothstep(d, 0.72, 1.0);
        }
      }
    },
    passes(r, camera) {
      renderer = r;
      viewer = camera;
      pass ??= createPointillismPass(5);
      return [pass];
    },
    dispose() {
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        for (const mat of mats) mat.dispose();
      });
      sun.shadow.map?.dispose();
      pass?.dispose();
    },
    debug: {
      clip: (name: string) => people[name]?.current ?? null,
      people: () => Object.keys(people).length,
      show: (name: string, on: boolean) => { const o = scene.getObjectByName(name); if (o) o.visible = on; return !!o; },
      position: (name: string) => {
        const p = people[name]?.root.position;
        return p ? [p.x, p.y, p.z] : null;
      },
    },
  };
}
