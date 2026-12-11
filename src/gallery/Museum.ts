import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CameraPose, Vec3, WorldId } from '../core/types';
import { loadGLB, loadManifest, url } from '../core/assets';
import { Character } from '../core/Character';
import { fitToHeight, measure } from '../core/fit';
import { WORLD_INFO } from '../content/worlds';

/** The building's key planes (metres). The gallery room spans z -4.5..4.5; the lobby runs from its front wall to the facade. */
export const MUSEUM = {
  facadeZ: 12,
  galleryDoorZ: 4.5,
  /** The lower of the two doorways the drone flies through (the gallery's). */
  doorHeight: 3.0,
  platformFront: 14.8,
  stepsEnd: 17.3,
  plazaY: -1.5,
  /** Floor height under a point on the drone's line (x = 0): inside and the portico at 0, the steps down to the plaza. */
  groundAt(z: number): number {
    if (z <= MUSEUM.platformFront) return 0;
    if (z >= MUSEUM.stepsEnd) return MUSEUM.plazaY;
    return (MUSEUM.plazaY * (z - MUSEUM.platformFront)) / (MUSEUM.stepsEnd - MUSEUM.platformFront);
  },
};

/** Seconds: how long the facade waits for the click that unlocks sound before flying in anyway, then the glide in. */
export const INTRO = { wait: 4, glide: 6 };

const smooth = (e0: number, e1: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

const PATH = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 1.2, 44),
  new THREE.Vector3(0, 4.5, 33),
  new THREE.Vector3(0, 3.6, 22),
  new THREE.Vector3(0, 2.6, 15.5),
  new THREE.Vector3(0, 2.1, 11.5),
  new THREE.Vector3(0, 1.85, 7.5),
], false, 'centripetal');
const FACADE_LOOK: Vec3 = [0, 6.5, MUSEUM.facadeZ];

/**
 * The drone shot, k 0..1 over the glide: from the plaza looking up at the facade, up the steps, through the doors and
 * the lobby, ending exactly on the gallery's start view.
 */
export function introPose(k: number, end: CameraPose): CameraPose {
  if (k >= 1) return { position: [...end.position], target: [...end.target], fov: end.fov };
  const e = 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, k));
  // the last stretch, from the lobby to the gallery start, is a straight line so it lands exactly
  const tail = 0.86;
  let p: THREE.Vector3;
  if (e < tail) p = PATH.getPointAt(e / tail);
  else {
    const a = PATH.getPointAt(1);
    p = a.clone().lerp(new THREE.Vector3(...end.position), (e - tail) / (1 - tail));
  }
  const w = smooth(0.2, 0.75, e);
  const target: Vec3 = [
    FACADE_LOOK[0] + (end.target[0] - FACADE_LOOK[0]) * w,
    FACADE_LOOK[1] + (end.target[1] - FACADE_LOOK[1]) * w,
    FACADE_LOOK[2] + (end.target[2] - FACADE_LOOK[2]) * w,
  ];
  return { position: [p.x, p.y, p.z], target, fov: 50 + (end.fov - 50) * e };
}

/** How far open the front doors are (0..1) when the drone is at z: they swing open as it comes up the steps. */
export function doorOpen(z: number): number {
  return smooth(MUSEUM.facadeZ + 13, MUSEUM.facadeZ + 4, z);
}

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Light stone slabs with dark joints. */
function slabs(): THREE.CanvasTexture {
  const t = canvasTexture(512, 512, (g) => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const l = 74 + rnd() * 8;
      g.fillStyle = `hsl(36, 14%, ${l}%)`;
      g.fillRect(x * 128, y * 128, 128, 128);
    }
    g.strokeStyle = 'rgba(90,75,55,0.55)';
    g.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 512); g.stroke();
      g.beginPath(); g.moveTo(0, i * 128); g.lineTo(512, i * 128); g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Black and white marble squares, set on the diagonal. */
function marble(): THREE.CanvasTexture {
  const t = canvasTexture(512, 512, (g) => {
    g.fillStyle = '#e9e4da';
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#2b2622';
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) g.fillRect(x * 128, y * 128, 128, 128);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.rotation = Math.PI / 4;
  return t;
}

function text(lines: { t: string; font: string; color: string; y: number; spacing?: number }[], w: number, h: number, bg?: string): THREE.CanvasTexture {
  return canvasTexture(w, h, (g) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const l of lines) {
      g.font = l.font;
      g.fillStyle = l.color;
      const spaced = l.spacing ? l.t.split('').join(String.fromCharCode(8202).repeat(l.spacing)) : l.t;
      g.fillText(spaced, w / 2, l.y);
    }
  });
}

/** A hanging banner: fabric, the painting, its title and artist. */
function banner(id: WorldId | null, color: string): THREE.Mesh {
  const W = 512, H = 1280;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const paint = (img?: HTMLImageElement) => {
    g.fillStyle = color;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(235,215,170,0.8)';
    g.lineWidth = 6;
    g.strokeRect(22, 22, W - 44, H - 44);
    g.textAlign = 'center';
    g.fillStyle = '#f1e6cc';
    if (id) {
      const info = WORLD_INFO[id];
      if (img) {
        const iw = W - 100, ih = Math.min(640, (iw * img.height) / img.width);
        const iw2 = (ih * img.width) / img.height;
        g.drawImage(img, (W - iw2) / 2, 90, iw2, ih);
      }
      g.font = 'italic 52px Georgia, serif';
      const words = info.title.split(' ');
      let line = '', y = 860;
      for (const w of words) {
        if (g.measureText(line + w).width > W - 90) { g.fillText(line.trim(), W / 2, y); line = ''; y += 62; }
        line += w + ' ';
      }
      g.fillText(line.trim(), W / 2, y);
      g.font = '30px Georgia, serif';
      g.fillText(info.artist.toUpperCase(), W / 2, y + 80);
    } else {
      g.font = '600 64px Georgia, serif';
      for (const [i, w] of ['THROUGH', 'THE', 'FRAME'].entries()) g.fillText(w, W / 2, 330 + i * 110);
      g.font = 'italic 38px Georgia, serif';
      g.fillText('Three masterpieces', W / 2, 760);
      g.fillText('you can step into', W / 2, 812);
      g.font = '26px Georgia, serif';
      g.fillText('NOW SHOWING', W / 2, 980);
    }
    tex.needsUpdate = true;
  };
  paint();
  if (id) {
    const img = new Image();
    img.onload = () => paint(img);
    img.src = url(WORLD_INFO[id].painting);
  }
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.12 });
  return new THREE.Mesh(new THREE.PlaneGeometry(2.3, 5.75), mat);
}

function sky(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {},
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, -0.2, 1.0);
        vec3 horizon = vec3(0.96, 0.85, 0.69), mid = vec3(0.74, 0.82, 0.9), top = vec3(0.42, 0.6, 0.82);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.18, h));
        col = mix(col, top, smoothstep(0.18, 0.75, h));
        // a few long, soft late-afternoon clouds
        float band = sin(vDir.x * 9.0 + vDir.y * 40.0) * sin(vDir.z * 7.0 - vDir.y * 31.0);
        col = mix(col, vec3(1.0, 0.95, 0.88), smoothstep(0.55, 0.95, band) * smoothstep(0.05, 0.2, h) * (1.0 - smoothstep(0.35, 0.6, h)) * 0.5);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), mat);
  m.renderOrder = -1;
  m.frustumCulled = false;
  return m;
}

/** A shape with rectangular and arched holes, extruded: walls the drone can fly through. */
function wallWithOpenings(w: number, h: number, depth: number, holes: { x: number; w: number; h: number; arch?: boolean; y?: number }[], mat: THREE.Material): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
  for (const o of holes) {
    const p = new THREE.Path();
    const y0 = o.y ?? 0;
    const top = o.arch ? o.h - o.w / 2 : o.h;
    p.moveTo(o.x - o.w / 2, y0);
    p.lineTo(o.x + o.w / 2, y0);
    p.lineTo(o.x + o.w / 2, y0 + top);
    if (o.arch) p.absarc(o.x, y0 + top, o.w / 2, 0, Math.PI, false);
    else p.lineTo(o.x - o.w / 2, y0 + top);
    p.lineTo(o.x - o.w / 2, y0);
    s.holes.push(p);
  }
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 16 });
  return new THREE.Mesh(geo, mat);
}

/**
 * The museum around the gallery: a neoclassical front on a plaza, a marble lobby, and the doorway into the gallery.
 * V2Fun supplies the statues, lamps, urns and the visitors crossing the plaza.
 */
export class Museum {
  readonly root = new THREE.Group();
  /** Resolves when the V2Fun props are in (or have failed): the intro waits for it, briefly. */
  readonly ready: Promise<void>;
  private doors: THREE.Group[] = [];
  private sun: THREE.DirectionalLight;
  private visitors: Character[] = [];

  constructor(scene: THREE.Scene) {
    this.root.name = 'museum';
    scene.add(this.root);
    const stone = new THREE.MeshStandardMaterial({ color: '#e7ddcb', roughness: 0.92 });
    const stoneDark = new THREE.MeshStandardMaterial({ color: '#cdbfa6', roughness: 0.95 });
    const column = new THREE.MeshStandardMaterial({ color: '#f0e8d8', roughness: 0.85 });
    const F = MUSEUM.facadeZ, P = MUSEUM.plazaY;

    this.root.add(sky());

    // the late-afternoon sun on the front; it fades out as you come inside, so the gallery keeps its own light
    this.sun = new THREE.DirectionalLight('#ffd7a3', 0);
    this.sun.position.set(18, 26, 50);
    this.sun.target.position.set(0, 4, F);
    this.root.add(this.sun, this.sun.target);

    // ground: grass all round, the paved plaza in front
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ color: '#8f9d62', roughness: 1 }));
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = P - 0.02;
    const plazaTex = slabs();
    plazaTex.repeat.set(11, 9);
    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(48, 40), new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.9 }));
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.set(0, P, MUSEUM.stepsEnd + 20);
    this.root.add(grass, plaza);

    // the podium and the steps up to the portico
    // (its top sits 2 cm under the floors inside, or the two fight over the same pixels)
    const podium = new THREE.Mesh(new THREE.BoxGeometry(36, -P - 0.02, MUSEUM.platformFront - F + 19), stoneDark);
    podium.position.set(0, (P - 0.02) / 2, (MUSEUM.platformFront + F - 19) / 2);
    this.root.add(podium);
    for (let i = 0; i < 5; i++) {
      const z0 = MUSEUM.platformFront + i * 0.5;
      const top = -0.25 * (i + 1);
      const step = new THREE.Mesh(new THREE.BoxGeometry(22, top - P, MUSEUM.stepsEnd - z0), stone);
      step.position.set(0, (top + P) / 2, (z0 + MUSEUM.stepsEnd) / 2);
      this.root.add(step);
    }

    // the building: sides and roof (seen from outside only), and the front wall with its doors and windows
    const W = 34, H = 15, back = -7;
    const side = new THREE.Mesh(new THREE.PlaneGeometry(F - back, H), stone);
    side.rotation.y = -Math.PI / 2;
    side.position.set(-W / 2, H / 2, (F + back) / 2);
    const side2 = side.clone();
    side2.rotation.y = Math.PI / 2;
    side2.position.x = W / 2;
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(W, F - back), stoneDark);
    roof.rotation.x = -Math.PI / 2;
    roof.position.set(0, H, (F + back) / 2);
    const windows = [-11.2, -7.6, 7.6, 11.2].map((x) => ({ x, w: 1.6, h: 4.2, y: 1.4, arch: true }));
    const front = wallWithOpenings(W, H, 0.6, [{ x: 0, w: 3.0, h: 5.5, arch: true }, ...windows], stone);
    front.position.z = F - 0.6;
    this.root.add(side, side2, roof, front);
    const glass = new THREE.MeshStandardMaterial({ color: '#1c2430', roughness: 0.15, metalness: 0.6, envMapIntensity: 1.2 });
    for (const o of windows) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), glass);
      pane.position.set(o.x, o.y + o.h / 2, F - 0.3);
      this.root.add(pane);
    }
    // the fanlight over the doors glows warm from the lobby
    const fan = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#f6d9a0' }));
    fan.position.set(0, 4.0, F - 0.3);
    this.root.add(fan);

    // the doors: two leaves that swing in
    const wood = new THREE.MeshStandardMaterial({
      color: '#5a3a24', roughness: 0.6,
      map: canvasTexture(256, 512, (g) => {
        g.fillStyle = '#7b5536'; g.fillRect(0, 0, 256, 512);
        g.strokeStyle = '#3f2717'; g.lineWidth = 10;
        g.strokeRect(30, 30, 196, 200); g.strokeRect(30, 270, 196, 210);
      }),
    });
    for (const s of [-1, 1]) {
      const hinge = new THREE.Group();
      hinge.position.set(s * 1.5, 0, F - 0.3);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.5, 4.0, 0.12), wood);
      leaf.position.set(-s * 0.75, 2.0, 0);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.9, roughness: 0.3 }));
      knob.position.set(-s * 1.35, 1.9, 0.1);
      hinge.add(leaf, knob);
      hinge.userData.side = s;
      this.root.add(hinge);
      this.doors.push(hinge);
    }

    // the portico: eight columns, the entablature with the name, the pediment
    for (const x of [-13, -9.4, -5.8, -2.2, 2.2, 5.8, 9.4, 13]) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.35, 24), stoneDark);
      base.position.set(x, 0.175, 14);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 8.5, 24), column);
      shaft.position.set(x, 0.35 + 4.25, 14);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.4, 1.2), stoneDark);
      cap.position.set(x, 9.3, 14);
      this.root.add(base, shaft, cap);
    }
    const entab = new THREE.Mesh(new THREE.BoxGeometry(28, 1.4, 3.4), stone);
    entab.position.set(0, 10.2, 13.6);
    const frieze = new THREE.Mesh(new THREE.PlaneGeometry(26, 1.1), new THREE.MeshStandardMaterial({
      transparent: true, roughness: 0.9,
      map: text([{ t: 'THROUGH  THE  FRAME', font: '600 92px Georgia, serif', color: '#6d5a40', y: 64, spacing: 3 }], 2048, 128),
    }));
    frieze.position.set(0, 10.2, 15.31);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(29, 0.35, 3.8), stoneDark);
    cornice.position.set(0, 11.07, 13.6);
    const tri = new THREE.Shape();
    tri.moveTo(-14.5, 0); tri.lineTo(14.5, 0); tri.lineTo(0, 3.4); tri.lineTo(-14.5, 0);
    const pediment = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 3.4, bevelEnabled: false }), stone);
    pediment.position.set(0, 11.25, 11.9);
    const inner = new THREE.Shape();
    inner.moveTo(-12.4, 0); inner.lineTo(12.4, 0); inner.lineTo(0, 2.6); inner.lineTo(-12.4, 0);
    const tympanum = new THREE.Mesh(new THREE.ShapeGeometry(inner), stoneDark);
    tympanum.position.set(0, 11.55, 15.31);
    // a gilded picture frame in the tympanum
    const emblem = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.09, 8, 4), new THREE.MeshStandardMaterial({ color: '#c79a3e', metalness: 0.85, roughness: 0.35 }));
    emblem.rotation.z = Math.PI / 4;
    emblem.scale.set(1.3, 1, 1);
    emblem.position.set(0, 12.45, 15.35);
    this.root.add(entab, frieze, cornice, pediment, tympanum, emblem);

    // banners between the columns
    const rod = new THREE.MeshStandardMaterial({ color: '#3b2c1e', roughness: 0.6 });
    for (const [x, id, color] of [[-7.6, 'hokusai', '#1f2c4a'], [-4.0, 'vangogh', '#23395a'], [4.0, 'seurat', '#2f4a33'], [7.6, null, '#7a2420']] as const) {
      const b = banner(id, color);
      b.position.set(x, 9.5 - 0.35 - 5.75 / 2, 14.1);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6), rod);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(x, 9.5 - 0.3, 14.1);
      this.root.add(b, bar);
    }

    // the lobby: marble floor, a red runner to the gallery, warm walls
    const lobbyLen = F - 0.6 - MUSEUM.galleryDoorZ;
    const marbleTex = marble();
    marbleTex.repeat.set(5, 4);
    const lobbyFloor = new THREE.Mesh(new THREE.PlaneGeometry(10, lobbyLen), new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.25 }));
    lobbyFloor.rotation.x = -Math.PI / 2;
    lobbyFloor.position.set(0, 0.002, MUSEUM.galleryDoorZ + lobbyLen / 2);
    const runner = new THREE.Mesh(new THREE.PlaneGeometry(1.8, lobbyLen), new THREE.MeshStandardMaterial({ color: '#8c2a22', roughness: 1 }));
    runner.rotation.x = -Math.PI / 2;
    runner.position.set(0, 0.006, MUSEUM.galleryDoorZ + lobbyLen / 2);
    const lobbyWall = new THREE.MeshStandardMaterial({ color: '#d8c7a8', roughness: 0.9, side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(lobbyLen, 6), lobbyWall);
      wall.rotation.y = (s * Math.PI) / 2;
      wall.position.set(-s * 5, 3, MUSEUM.galleryDoorZ + lobbyLen / 2);
      this.root.add(wall);
      for (const z of [6.5, 10]) {
        const sconce = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffe2a8' }));
        sconce.position.set(s * -4.85, 3.1, z);
        this.root.add(sconce);
      }
    }
    const lobbyCeil = new THREE.Mesh(new THREE.PlaneGeometry(10, lobbyLen), new THREE.MeshStandardMaterial({ color: '#efe6d6', roughness: 1, emissive: '#cdbfa6', emissiveIntensity: 0.5 }));
    lobbyCeil.rotation.x = Math.PI / 2;
    lobbyCeil.position.set(0, 6, MUSEUM.galleryDoorZ + lobbyLen / 2);
    const lamp = new THREE.PointLight('#ffd9a0', 6, 14, 1.2);
    lamp.position.set(0, 5, 8);
    this.root.add(lobbyFloor, runner, lobbyCeil, lamp);

    // the wall between the lobby and the gallery, with the gallery's doorway and its sign
    const between = wallWithOpenings(13, 6, 0.3, [{ x: 0, w: 2.4, h: MUSEUM.doorHeight }], new THREE.MeshStandardMaterial({ color: '#d9cdb6', roughness: 0.95 }));
    between.position.z = MUSEUM.galleryDoorZ - 0.15;
    const trim = new THREE.MeshStandardMaterial({ color: '#3b2a1d', roughness: 0.5 });
    for (const [w, h, x, y] of [[0.14, MUSEUM.doorHeight, -1.27, MUSEUM.doorHeight / 2], [0.14, MUSEUM.doorHeight, 1.27, MUSEUM.doorHeight / 2], [2.68, 0.14, 0, MUSEUM.doorHeight + 0.07]] as const) {
      for (const z of [MUSEUM.galleryDoorZ - 0.18, MUSEUM.galleryDoorZ + 0.18]) {
        const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), trim);
        t.position.set(x, y, z);
        this.root.add(t);
      }
    }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.6), new THREE.MeshBasicMaterial({
      transparent: true,
      map: text([{ t: 'GALLERY  I  ·  THROUGH THE FRAME', font: '600 46px Georgia, serif', color: '#4a3626', y: 48, spacing: 1 }], 1024, 96),
    }));
    sign.position.set(0, MUSEUM.doorHeight + 0.6, MUSEUM.galleryDoorZ + 0.17);
    this.root.add(between, sign);

    this.ready = this.loadProps();
  }

  private async loadProps(): Promise<void> {
    try {
      const m = await loadManifest();
      const e = m.museum ?? {};
      const [statue, lamp, urn, visitor] = await Promise.all(['statue', 'lamp', 'urn', 'visitor'].map((n) => (e[n] ? loadGLB(e[n].url).catch(() => null) : Promise.resolve(null))));
      const P = MUSEUM.plazaY;
      const put = (g: GLTF | null, h: number, at: Vec3, rot = 0) => {
        if (!g) return;
        const o = fitToHeight(g.scene.clone(), h);
        o.position.set(...at);
        o.rotation.y = rot;
        this.root.add(o);
      };
      // statues on plinths either side of the steps
      for (const s of [-1, 1]) {
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 1.6), new THREE.MeshStandardMaterial({ color: '#cdbfa6', roughness: 0.95 }));
        plinth.position.set(s * 12.6, P + 0.7, 18.4);
        this.root.add(plinth);
        put(statue, 2.6, [s * 12.6, P + 1.4, 18.4], -s * 0.35);
      }
      // lamps lining the approach
      for (const z of [20, 27, 34]) for (const s of [-1, 1]) put(lamp, 3.6, [s * 4.6, P, z], s > 0 ? Math.PI : 0);
      // urns at the ends of the portico and by the gallery doorway
      for (const s of [-1, 1]) {
        put(urn, 1.3, [s * 15.6, 0, 14.4]);
        put(urn, 1.1, [s * 2.0, 0, MUSEUM.galleryDoorZ + 0.7]);
      }
      // visitors on the plaza: two walking, one stopped to look up at the front
      if (visitor) {
        const walk = (path: Vec3[], speed: number) => {
          const v = this.person(visitor, 'walk');
          if (v) v.followPath(path, speed, true);
        };
        walk([[-15, P, 24], [15, P, 25]], 1.1);
        walk([[9, P, 36], [-3, P, 22], [-12, P, 19.5]], 0.95);
        const looker = this.person(visitor, 'look');
        if (looker) { looker.root.position.set(6.5, P, 23); looker.root.rotation.y = Math.PI + 0.3; }
      }
    } catch {
      /* the museum stands without its props */
    }
  }

  private person(g: GLTF, clip: string): Character | null {
    const c = Character.fromGLTF(g);
    if (!c.action(clip)) return null;
    const s = 1.74 / Math.max(0.2, measure(c.root).getSize(new THREE.Vector3()).y);
    c.play(clip, { fade: 0 });
    c.update(Math.random() * 2);
    c.root.children[0].position.y -= measure(c.root).min.y;
    c.root.children[0].scale.multiplyScalar(s);
    c.root.children[0].position.multiplyScalar(s);
    this.root.add(c.root);
    this.visitors.push(c);
    return c;
  }

  setDoors(open: number): void {
    for (const d of this.doors) d.rotation.y = (d.userData.side as number) * -open * 1.75;
  }

  /** 0..1: the outdoor sun, on for the arrival, off once inside. */
  setSun(k: number): void {
    this.sun.intensity = 2.2 * k;
  }

  update(dt: number): void {
    for (const v of this.visitors) v.update(dt);
  }
}
