import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { HotspotDef, World } from '../../core/types';
import { loadAll, loadManifest } from '../../core/assets';
import { Character } from '../../core/Character';
import { fitToHeight, measure } from '../../core/fit';
import { createPainterlyPass } from '../../post/painterly';
import { quality } from '../../core/quality';
import { createSkyDome, SKY, skyDir } from './sky.glsl';
import { createGround, roadInfo, roadPoint } from './ground';
import { createCanes, createHills } from './canes';

/** Every V2Fun model this world places. */
export const VANGOGH_ASSETS = ['cypress', 'inn', 'cart', 'horse', 'walker1', 'walker2'] as const;
type Asset = (typeof VANGOGH_ASSETS)[number];

const START = new THREE.Vector3(0.3, 1.6, 6);

/** Where along the road (metres from its start) a point lies. */
const alongAt = (x: number, z: number) => roadInfo(x, z).along;

/** Yaw that faces down the road (towards the viewer) at `along`. */
function towardsViewer(along: number): number {
  const [ax, , az] = roadPoint(along + 0.5);
  const [bx, , bz] = roadPoint(along - 0.5);
  return Math.atan2(bx - ax, bz - az);
}

/** A point `dist` metres from the start camera in sky direction (azimuth, elevation). */
function skyPoint(p: THREE.Vector2, dist: number): THREE.Vector3 {
  return skyDir(p).multiplyScalar(dist).add(START);
}

/**
 * V2Fun textures already carry the painted colour: make them matte and partly self-lit, so the
 * colours read like paint from every side and light only shapes them.
 */
function matte(obj: THREE.Object3D, glow = 0.45): void {
  obj.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (!m || !('roughness' in m)) return;
    m.roughness = 1;
    m.metalness = 0;
    m.envMapIntensity = 0;
    if (m.map) { m.emissiveMap = m.map; m.emissive.setScalar(glow); }
    m.needsUpdate = true;
  });
}

/**
 * Road with Cypress and Star (Saint-Rémy, May 1890): a swirling night sky with a star and a crescent
 * moon, a road through tall yellow canes, an old inn, a cart and horse, and two late wayfarers.
 */
export function createVanGoghWorld(): World {
  const scene = new THREE.Scene();
  const lite = quality.postFx === 'cheap';
  const sky = createSkyDome(lite);
  const ground = createGround(lite);
  const canes = createCanes(lite ? 7000 : 24000);
  const hills = createHills();
  scene.add(sky, ground, canes, hills);
  scene.add(new THREE.HemisphereLight('#a9bdf0', '#a07a34', 2.3));
  const starLight = new THREE.DirectionalLight('#fff0c4', 1.3);
  starLight.position.copy(skyDir(SKY.star)).multiplyScalar(50);
  scene.add(starLight);

  const walkers: Character[] = [];
  let horse: THREE.Object3D | null = null;
  const timed = [sky, canes, ground].map((m) => m.material as THREE.ShaderMaterial);

  // anchors for hotspots exist before the models load, so the hotspot list is fixed from the start
  const cypressSpot = new THREE.Group();
  cypressSpot.name = 'cypress-spot';
  const starSpot = new THREE.Mesh(new THREE.SphereGeometry(14, 8, 6), new THREE.MeshBasicMaterial());
  starSpot.visible = false;
  starSpot.name = 'star-spot';
  starSpot.position.copy(skyPoint(new THREE.Vector2(SKY.star.x + 0.02, SKY.star.y - 0.17), 300)); // marker lands just under the star
  const wayfarers = new THREE.Group();
  wayfarers.name = 'wayfarers';
  scene.add(cypressSpot, starSpot, wayfarers);

  const hotspots: HotspotDef[] = [
    {
      id: 'cypress',
      kind: 'note',
      title: 'The cypress',
      body: 'A year before this painting, Van Gogh told his brother Theo that cypresses were always on his mind: as beautiful in line and proportion as an Egyptian obelisk. Here one splits the night in two, the star on its left and the moon on its right.',
      object: cypressSpot,
      markerScale: 0.9,
    },
    {
      id: 'star',
      kind: 'note',
      title: 'A star of exaggerated brilliance',
      body: 'Painted in May 1890, his last canvas at Saint-Rémy. A month later, in an unfinished letter to Gauguin, he described it: a slender crescent moon, one star of exaggerated brilliance, a road lined with tall yellow canes, low blue hills, an old inn with lit windows, a tall dark cypress, and on the road a yellow cart, a white horse and two late travellers.',
      object: starSpot,
      markerScale: 16,
    },
    {
      id: 'wayfarers',
      kind: 'react',
      title: 'Two late wayfarers',
      object: wayfarers,
      onActivate: async () => { await Promise.all(walkers.map((w) => w.react('wave', 'walk'))); },
    },
  ];

  async function placeModels(gltfs: Map<Asset, GLTF>): Promise<void> {
    const get = (name: Asset) => gltfs.get(name);

    // the cypress: centre of the canvas, just left of where the road bends, taller than the frame
    const cy = get('cypress');
    if (cy) {
      const tree = fitToHeight(cy.scene, 17);
      matte(tree);
      tree.position.set(-0.6, 0, -9.5);
      tree.rotation.y = 0.4;
      scene.add(tree);
      const b = measure(tree);
      cypressSpot.position.set(-0.6, 0, -9.5);
      const anchor = new THREE.Mesh(new THREE.BoxGeometry(b.max.x - b.min.x, b.max.y * 0.42, b.max.z - b.min.z), new THREE.MeshBasicMaterial());
      anchor.visible = false;
      anchor.position.y = b.max.y * 0.21;
      cypressSpot.add(anchor);
      // smaller cypresses huddle behind the inn
      for (const [x, z, h, r] of [[21.5, -29, 9, 1.2], [24.5, -27, 7.5, 2.6], [18.5, -31.5, 8, 4.1], [26.5, -31, 10, 0.3]]) {
        const small = fitToHeight(cy.scene.clone(), h);
        small.position.set(x, 0, z);
        small.rotation.y = r;
        scene.add(small);
      }
    }

    // the old inn, right of the road where it fades out, its windows lit
    const inn = get('inn');
    if (inn) {
      const house = fitToHeight(inn.scene, 6.5);
      matte(house);
      house.position.set(19.5, 0, -24.5);
      house.rotation.y = -0.9;
      scene.add(house);
      const glow = new THREE.PointLight('#ffae4a', 60, 18, 2);
      glow.position.set(18, 2, -21.5);
      scene.add(glow);
    }

    // a yellow cart harnessed to a white horse, on the road, heading towards us
    const cartAlong = alongAt(8.6, -14.2);
    const yaw = towardsViewer(cartAlong);
    const cartModel = get('cart');
    if (cartModel) {
      const cart = fitToHeight(cartModel.scene, 2.1);
      matte(cart);
      cart.position.set(...roadPoint(cartAlong, -0.5));
      cart.rotation.y = yaw + Math.PI / 2;
      scene.add(cart);
    }
    const horseModel = get('horse');
    if (horseModel) {
      const h = fitToHeight(horseModel.scene, 2.0);
      matte(h);
      const holder = new THREE.Group();
      holder.add(h);
      holder.position.set(...roadPoint(cartAlong - 2.9, -0.5));
      holder.rotation.y = yaw + Math.PI / 2;
      scene.add(holder);
      horse = h;
    }

    // two late wayfarers walking the road near us, side by side
    for (const [i, name] of (['walker1', 'walker2'] as const).entries()) {
      const g = get(name);
      if (!g) continue;
      const w = Character.fromGLTF(g);
      matte(w.root);
      w.play('walk', { fade: 0 });
      w.update(0.01);
      // stand the feet on the road and make both men the same height
      const b = measure(w.root);
      w.root.children[0].position.y -= b.min.y;
      const height = b.max.y - b.min.y;
      if (height > 0.5) w.root.scale.setScalar(1.75 / height);
      const offset = i === 0 ? -0.45 : -1.25;
      const from = alongAt(1.7, -1.8) + 9;
      const to = alongAt(1.7, -1.8) - 3.5;
      w.followPath([roadPoint(from + i * 0.4, offset), roadPoint((from + to) / 2, offset), roadPoint(to + i * 0.4, offset)], 1.05, true);
      wayfarers.add(w.root);
      walkers.push(w);
    }
  }

  let painterly: ReturnType<typeof createPainterlyPass> | null = null;
  let viewer: THREE.Camera | null = null;
  const bounds = { center: [0.8, 3] as [number, number], radius: 6, eyeHeight: 1.6 };

  return {
    id: 'vangogh',
    scene,
    startPose: { position: START.toArray() as [number, number, number], target: [0.6, 6.2, -10], fov: 58 },
    bounds,
    hotspots,
    toneMapping: THREE.NeutralToneMapping,
    async load(onProgress) {
      const manifest = await loadManifest();
      const entries = VANGOGH_ASSETS.flatMap((name) => {
        const e = manifest.vangogh?.[name];
        return e ? [[name, e.url] as const] : [];
      });
      const gltfs = await loadAll(entries.map(([, u]) => u), onProgress);
      await placeModels(new Map(entries.map(([name], i) => [name, gltfs[i]])));
    },
    update(dt, t) {
      for (const m of timed) m.uniforms.uTime.value = t;
      for (const w of walkers) w.update(dt);
      if (painterly && viewer) {
        const d = Math.hypot(viewer.position.x - bounds.center[0], viewer.position.z - bounds.center[1]) / bounds.radius;
        painterly.uniforms.edge.value = THREE.MathUtils.smoothstep(d, 0.72, 1.0);
      }
      if (horse) {
        horse.position.y = Math.abs(Math.sin(t * 2.2)) * 0.03;
        horse.rotation.x = Math.sin(t * 2.2) * 0.015;
      }
    },
    passes(_renderer, camera) {
      viewer = camera;
      painterly ??= createPainterlyPass(3, { grain: 0.05, saturation: 1.12 });
      return [painterly];
    },
    dispose() {
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        for (const mat of mats) mat.dispose();
      });
      painterly?.dispose();
    },
    debug: {
      /** Show or hide a named part (sky, ground, canes, hills) — for profiling. */
      show: (name: string, on: boolean) => { const o = scene.getObjectByName(name); if (o) o.visible = on; return !!o; },
      clip: (i: number) => walkers[i]?.current ?? null,
      walkers: () => walkers.length,
      canes: () => (canes.geometry as THREE.InstancedBufferGeometry).instanceCount,
      walkerPosition: (i: number) => walkers[i]?.root.position.toArray() ?? null,
      edge: () => painterly?.uniforms.edge.value ?? 0,
    },
  };
}
