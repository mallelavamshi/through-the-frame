import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { HotspotDef, World } from '../../core/types';
import { loadAll, loadManifest } from '../../core/assets';
import { Character } from '../../core/Character';
import { fitToLength, measure, surfaceHeight } from '../../core/fit';
import { quality } from '../../core/quality';
import { createUkiyoePasses } from '../../post/ukiyoe';
import { createOcean, oceanHeight } from './ocean.glsl';
import { buildGreatWave, faceHeight } from './wave';
import { sound } from '../../core/Sound';

/** Where a boat floats: on the swell, or on the great wave's face where that is higher. */
function seaLevel(x: number, z: number, t: number): number {
  return Math.max(oceanHeight(x, z, t), faceHeight(x, z));
}

export const HOKUSAI_ASSETS = ['boat', 'rower1', 'rower2', 'rower3'] as const;
type Asset = (typeof HOKUSAI_ASSETS)[number];

/** Far away and a little left, so from the boat it sits under the curl of the wave, as in the print. */
const FUJI = new THREE.Vector3(-185, 0, -760);
const BOAT_LENGTH = 13;
/** Turn applied to the V2Fun hull so its bow points -z. */
const BOW_TURN = 0;

/** Paper sky: cream overhead, the grey printed gradient (bokashi) rising behind Fuji, soft clouds. */
function createPaperSky(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uFuji: { value: Math.atan2(FUJI.x, -FUJI.z) } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = mat3(modelMatrix) * position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * vDir, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uFuji;
      varying vec3 vDir;
      vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
      float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(h1(i), h1(i + vec2(1, 0)), u.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), u.x), u.y);
      }
      void main() {
        vec3 d = normalize(vDir);
        float el = asin(clamp(d.y, -1.0, 1.0));
        float az = atan(d.x, -d.z);
        vec3 col = mix(lin(vec3(0.89, 0.83, 0.69)), lin(vec3(0.91, 0.86, 0.74)), smoothstep(0.0, 0.8, el));
        // the dark band is strongest around Fuji and fades upward
        float around = exp(-pow((az - uFuji) / 0.75, 2.0));
        float band = (1.0 - smoothstep(0.0, 0.2, el)) * (0.35 + 0.65 * around);
        col = mix(col, lin(vec3(0.44, 0.42, 0.39)), band * 0.85);
        // soft cream clouds high on the right
        float n = vnoise(vec2(az * 3.0, el * 7.0)) * 0.6 + vnoise(vec2(az * 7.0, el * 14.0)) * 0.4;
        float cloud = smoothstep(0.58, 0.72, n) * smoothstep(0.15, 0.35, el) * smoothstep(-0.2, 0.4, az);
        col = mix(col, lin(vec3(0.96, 0.94, 0.88)), cloud * 0.7);
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), mat);
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  dome.name = 'sky';
  return dome;
}

/** Mount Fuji: a small, flat-coloured cone with a ragged snow cap and a deep blue base. */
function createFuji(): THREE.Mesh {
  const geo = new THREE.ConeGeometry(150, 56, 96, 8, true);
  geo.translate(0, 28, 0);
  const mat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec3 vP;
      void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vP;
      vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
      void main() {
        float a = atan(vP.x, vP.z);
        float snowLine = 34.0 + 5.0 * sin(a * 9.0) + 3.0 * sin(a * 23.0 + 1.0);
        vec3 col = vP.y > snowLine ? lin(vec3(0.96, 0.95, 0.9)) : (vP.y > snowLine - 7.0 ? lin(vec3(0.22, 0.33, 0.5)) : lin(vec3(0.13, 0.2, 0.36)));
        float edge = 1.0 - smoothstep(0.0, 1.2, abs(vP.y - snowLine) / max(fwidth(vP.y), 1e-4));
        col = mix(col, lin(vec3(0.07, 0.11, 0.22)), edge);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const fuji = new THREE.Mesh(geo, mat);
  fuji.position.copy(FUJI);
  fuji.name = 'fuji';
  return fuji;
}

/**
 * Flat print colours for V2Fun textures: unlit, so lighting never fights the woodblock look.
 * `wash` pulls the texture towards the paper colour (calms busy textures like deck planks).
 */
function printed(obj: THREE.Object3D, wash = 0): void {
  obj.traverse((o) => {
    const mesh = o as THREE.Mesh;
    const m = mesh.material as THREE.MeshStandardMaterial | undefined;
    if (!m || !('map' in m)) return;
    const basic = new THREE.MeshBasicMaterial({ map: m.map, color: m.color, side: m.side });
    if (wash > 0) {
      basic.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.64, 0.45), ${wash.toFixed(2)});`);
      };
    }
    mesh.material = basic;
    m.dispose();
  });
}

interface Boat { group: THREE.Group; x: number; z: number; yaw: number }

/**
 * The library "row" motion starts standing and ends crouched, pulling; keep its crouched part
 * (1.5–3.2 s) and rock through it back and forth, like the print's hunched rowers.
 */
function crouchedCrew(g: GLTF): { scene: THREE.Object3D; animations: THREE.AnimationClip[] } {
  const animations = g.animations.map((c) => {
    if (c.name.toLowerCase() !== 'row' || c.duration < 3) return c;
    return THREE.AnimationUtils.subclip(c, 'row', 45, Math.min(96, Math.floor(c.duration * 30)), 30);
  });
  return { scene: g.scene, animations };
}

/**
 * Under the Wave off Kanagawa (c. 1830–32): you crouch in one of three long boats as the great
 * wave rises on the left, its foam reaching like claws; Fuji sits small and still on the horizon.
 */
export function createHokusaiWorld(): World {
  const lite = quality.postFx === 'cheap';
  const scene = new THREE.Scene();
  const sky = createPaperSky();
  // everything except your own boat rocks around you, so you feel the swell
  const sea = new THREE.Group();
  sea.name = 'sea';
  const ocean = createOcean(700, lite ? 120 : 220);
  const wave = buildGreatWave(undefined, lite);
  const fuji = createFuji();
  sea.add(sky, ocean, wave.mesh, fuji);
  scene.add(sea);
  scene.add(new THREE.AmbientLight('#ffffff', 1));

  const ownBoat = new THREE.Group();
  ownBoat.name = 'own-boat';
  scene.add(ownBoat);
  const boats: Boat[] = [];
  const rowers: Character[] = [];
  const ownRowers: Character[] = [];

  const rowersSpot = new THREE.Group();
  rowersSpot.name = 'rowers-spot';
  ownBoat.add(rowersSpot);
  const waveSpot = new THREE.Mesh(new THREE.SphereGeometry(4, 8, 6), new THREE.MeshBasicMaterial());
  waveSpot.visible = false;
  waveSpot.name = 'wave-spot';
  waveSpot.position.copy(wave.lipPoint(-24)).add(new THREE.Vector3(-4, -8, 0));
  const fujiSpot = new THREE.Mesh(new THREE.SphereGeometry(40, 8, 6), new THREE.MeshBasicMaterial());
  fujiSpot.visible = false;
  fujiSpot.position.copy(FUJI).add(new THREE.Vector3(0, 30, 0));
  sea.add(waveSpot, fujiSpot);

  const bounds = { center: [0, 2.2] as [number, number], radius: 1.1, eyeHeight: 1.5, ground: 0,
    // aim up enough to keep the great wave's crest in frame
    followLift: 1.1 };
  const startPose = { position: [0.2, 1.5, 3.0] as [number, number, number], target: [-6, 7, -30] as [number, number, number], fov: 62 };

  const hotspots: HotspotDef[] = [
    {
      id: 'wave',
      kind: 'note',
      title: 'Under the Wave off Kanagawa',
      body: 'The first print in Hokusai\'s series Thirty-six Views of Mount Fuji, made around 1830–32, when he was about seventy. Its blue is Prussian blue, a synthetic European pigment newly available to Japanese printers; the publisher advertised it for the New Year of 1831.',
      object: waveSpot,
      markerScale: 3.5,
      onActivate: () => sound.oneShot('hk_crash'),
    },
    {
      id: 'fuji',
      kind: 'note',
      title: 'Fuji, very small',
      body: 'The series is about the mountain, yet here Fuji is the smallest thing in the picture, framed in the hollow of the wave like another wave far away. Everything moves except it.',
      object: fujiSpot,
      markerScale: 40,
    },
    {
      id: 'rowers',
      kind: 'react',
      title: 'The rowers',
      object: rowersSpot,
      onActivate: async () => { await Promise.all(ownRowers.map((r) => r.react('brace', 'row'))); },
    },
  ];

  function addRowers(boat: THREE.Group, gltfs: GLTF[], count: number, deckY: number, own: boolean): void {
    for (let i = 0; i < count; i++) {
      const r = Character.fromGLTF(crouchedCrew(gltfs[i % gltfs.length]));
      printed(r.root);
      r.play('row', { fade: 0, pingPong: true });
      const action = r.action('row');
      if (action) action.time = (i * 0.83) % action.getClip().duration;
      r.update(0.01);
      const b = measure(r.root);
      r.root.children[0].position.y -= b.min.y;
      // b is the crouched pose: a hunched rower is about 1.05 m from deck to back
      r.root.scale.setScalar(1.05 / Math.max(0.3, b.max.y - b.min.y));
      // pairs along the deck, facing the bow (-z in boat space)
      const along = -1.4 - Math.floor(i / 2) * 1.5;
      r.root.position.set(i % 2 ? 0.45 : -0.45, deckY, along);
      r.root.rotation.y = Math.PI;
      boat.add(r.root);
      rowers.push(r);
      if (own) ownRowers.push(r);
    }
  }

  async function place(gltfs: Map<Asset, GLTF>): Promise<void> {
    const boatGltf = gltfs.get('boat');
    const crew = (['rower1', 'rower2', 'rower3'] as const).map((n) => gltfs.get(n)).filter((g): g is GLTF => !!g);
    if (!boatGltf) return;
    const makeBoat = () => {
      const hull = fitToLength(boatGltf.scene.clone(), BOAT_LENGTH);
      printed(hull, 0.45);
      // the V2Fun boat already lies along z (bounds -0.9..0.9 in z, ±0.21 in x)
      hull.rotation.y = BOW_TURN;
      const holder = new THREE.Group();
      holder.add(hull);
      return { holder, height: measure(hull).max.y };
    };
    const own = makeBoat();
    // the hull sits 30% under the water line; the deck is 38% up the hull
    const sink = own.height * 0.3;
    own.holder.position.y = -sink;
    ownBoat.add(own.holder);
    // stand on the planking: measured down the middle of the walkable stretch (fallback: 38% up the hull)
    const deck = surfaceHeight(own.holder, [[0, 1.2], [0, 1.7], [0, 2.2], [0, 2.7], [0, 3.2], [0, -0.5], [0, -2]]) ?? own.height * 0.38 - sink;
    addRowers(ownBoat, crew, 4, deck, true);
    rowersSpot.position.set(0, deck, -2.2);
    const anchor = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 2.6), new THREE.MeshBasicMaterial());
    anchor.visible = false;
    anchor.position.y = 0.5;
    rowersSpot.add(anchor);
    bounds.eyeHeight = deck + 1.45;
    bounds.ground = deck;
    startPose.position[1] = bounds.eyeHeight;

    // the other two boats: one under the curl, its bow climbing the face; one on the right
    for (const [x, z, yaw] of [[-14, -23, Math.PI / 2], [9, -26, 1.25]] as const) {
      const other = makeBoat();
      const g = new THREE.Group();
      other.holder.position.y = -sink;
      g.add(other.holder);
      addRowers(g, crew, 6, deck, false);
      sea.add(g);
      boats.push({ group: g, x, z, yaw });
    }
  }

  let passes: ReturnType<typeof createUkiyoePasses> | null = null;
  const tilt = new THREE.Euler();

  return {
    id: 'hokusai',
    scene,
    startPose,
    bounds,
    hotspots,
    toneMapping: THREE.NeutralToneMapping,
    async load(onProgress) {
      const manifest = await loadManifest();
      const entries = HOKUSAI_ASSETS.flatMap((name) => {
        const e = manifest.hokusai?.[name];
        return e ? [[name, e.url] as const] : [];
      });
      const gltfs = await loadAll(entries.map(([, u]) => u), onProgress);
      await place(new Map(entries.map(([name], i) => [name, gltfs[i]])));
    },
    update(dt, t) {
      (ocean.material as THREE.ShaderMaterial).uniforms.uTime.value = t;
      wave.update(t);
      // the sea moves around your boat: lift and tilt it by the swell under the hull
      const h0 = oceanHeight(0, 0, t);
      const pitch = Math.atan2(oceanHeight(0, -5, t) - oceanHeight(0, 5, t), 10);
      const roll = Math.atan2(oceanHeight(1.2, 0, t) - oceanHeight(-1.2, 0, t), 2.4);
      sea.position.y = -h0;
      tilt.set(-pitch * 0.6, 0, -roll * 0.6);
      sea.rotation.copy(tilt);
      for (const b of boats) {
        const h = seaLevel(b.x, b.z, t);
        const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
        const bow = seaLevel(b.x - fx * 5, b.z - fz * 5, t), stern = seaLevel(b.x + fx * 5, b.z + fz * 5, t);
        b.group.position.set(b.x, h, b.z);
        b.group.rotation.set(Math.atan2(bow - stern, 10) * 0.8, b.yaw, 0, 'YXZ');
      }
      for (const r of rowers) r.update(dt);
    },
    passes() {
      passes ??= createUkiyoePasses({ flatten: lite ? 0.45 : 0.6 });
      return passes;
    },
    dispose() {
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        for (const mat of mats) mat.dispose();
      });
      for (const p of passes ?? []) p.dispose();
    },
    debug: {
      clip: (i: number) => ownRowers[i]?.current ?? null,
      rowers: () => rowers.length,
      show: (name: string, on: boolean) => { const o = scene.getObjectByName(name); if (o) o.visible = on; return !!o; },
      crest: (p: number) => wave.crest(p),
    },
  };
}
