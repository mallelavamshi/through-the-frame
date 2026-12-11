import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { CameraPose, WalkBounds, WorldId } from '../core/types';
import { WORLD_IDS, WORLD_INFO, titleLines } from '../content/worlds';
import { framePose } from '../core/Transition';
import { loadGLB, loadManifest, url } from '../core/assets';
import { fitToLength } from '../core/fit';
import { Museum } from './Museum';
import { matte } from '../core/matte';

const ROOM = { w: 13, h: 4.2, d: 9 };
const BACK_Z = -ROOM.d / 2;
const PAINT_Y = 1.75;
/** Painting heights in metres (landscape prints wider, Van Gogh portrait taller). */
const SIZE: Record<WorldId, { w: number; h: number }> = {
  hokusai: { w: 2.4, h: 2.4 / WORLD_INFO.hokusai.aspect },
  vangogh: { w: 1.5 * WORLD_INFO.vangogh.aspect * (1.9 / 1.5), h: 1.9 },
  seurat: { w: 2.4, h: 2.4 / WORLD_INFO.seurat.aspect },
};
const X: Record<WorldId, number> = { hokusai: -4.2, vangogh: 0, seurat: 4.2 };

function placardTexture(id: WorldId): THREE.CanvasTexture {
  const info = WORLD_INFO[id];
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#efe8da'; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#1d1a17';
  g.font = 'italic 600 34px Georgia, serif';
  wrap(g, info.title, 28, 58, 456, 38);
  g.font = '500 26px Georgia, serif';
  g.fillText(`${info.artist}, ${info.year}`, 28, 150);
  g.font = '20px Georgia, serif';
  g.fillStyle = '#5a5148';
  g.fillText(info.museum, 28, 186);
  g.fillStyle = '#8a6a2a';
  g.font = '600 18px Georgia, serif';
  g.fillText('CLICK THE PAINTING TO STEP INSIDE', 28, 230);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Big wall lettering above a painting: the title in italic serif, the artist and year beneath, a gold rule between. */
function titleTexture(id: WorldId): THREE.CanvasTexture {
  const [title, byline] = titleLines(id);
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 512;
  const g = c.getContext('2d')!;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  let size = 168;
  g.font = `italic 500 ${size}px Georgia, 'Times New Roman', serif`;
  while (g.measureText(title).width > 1960 && size > 90) { size -= 6; g.font = `italic 500 ${size}px Georgia, 'Times New Roman', serif`; }
  g.fillStyle = '#2b2119';
  g.fillText(title, 1024, 230);
  g.fillStyle = '#9c7a3c';
  g.fillRect(824, 318, 400, 6);
  g.font = "500 92px Georgia, 'Times New Roman', serif";
  g.fillStyle = '#5b4630';
  g.fillText(byline.toUpperCase().replace(' · ', '  ·  '), 1024, 452);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Oak floor: long planks with grain, drawn once into a canvas. */
function oakTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const g = c.getContext('2d')!;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const rows = 8, h = 1024 / rows;
  for (let r = 0; r < rows; r++) {
    let x = -rnd() * 400;
    while (x < 1024) {
      const len = 380 + rnd() * 420;
      const l = 31 + rnd() * 5, s = 36 + rnd() * 7;
      g.fillStyle = `hsl(30, ${s}%, ${l}%)`;
      g.fillRect(x, r * h, len, h);
      for (let k = 0; k < 14; k++) {
        g.strokeStyle = `rgba(70, 40, 18, ${0.05 + rnd() * 0.08})`;
        g.lineWidth = 1 + rnd() * 2;
        const y = r * h + rnd() * h;
        g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + len * 0.3, y + (rnd() - 0.5) * 10, x + len * 0.7, y + (rnd() - 0.5) * 10, x + len, y); g.stroke();
      }
      g.fillStyle = 'rgba(40, 24, 12, 0.55)';
      g.fillRect(x, r * h, 2, h);
      x += len;
    }
    g.fillStyle = 'rgba(40, 24, 12, 0.6)';
    g.fillRect(0, r * h, 1024, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 6.2);
  t.anisotropy = 8;
  return t;
}

function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lh: number) {
  let line = '';
  for (const word of text.split(' ')) {
    const test = line ? `${line} ${word}` : word;
    if (g.measureText(test).width > max && line) { g.fillText(line, x, y); line = word; y += lh; } else line = test;
  }
  g.fillText(line, x, y);
}

export class Gallery {
  readonly scene = new THREE.Scene();
  readonly bounds: WalkBounds = { center: [0, 0.6], radius: 3.4, eyeHeight: 1.6 };
  readonly startPose: CameraPose = { position: [0, 1.6, 3.4], target: [0, 1.6, BACK_Z], fov: 55 };
  readonly paintingMeshes = {} as Record<WorldId, THREE.Mesh>;
  readonly loaded = {} as Record<WorldId, boolean>;
  /** The building around the room: the front, the plaza and the lobby the arrival flies through. */
  readonly museum: Museum;

  constructor(renderer: THREE.WebGLRenderer) {
    const s = this.scene;
    s.background = new THREE.Color('#1a1612');
    const pmrem = new THREE.PMREMGenerator(renderer);
    s.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    s.environmentIntensity = 0.45;
    this.museum = new Museum(s);

    this.buildRoom();
    for (const id of WORLD_IDS) this.buildPainting(id, renderer);

    // daylight from the skylight, warm bounce from the oak floor
    s.add(new THREE.HemisphereLight('#fff3e0', '#7a5a3c', 1.25));
    const sky = new THREE.DirectionalLight('#fff6e8', 1.1);
    sky.position.set(1.5, 8, 2.5);
    s.add(sky);
  }

  framePoseFor(id: WorldId, aspect: number): CameraPose {
    const m = this.paintingMeshes[id];
    const sz = SIZE[id];
    return framePose([m.position.x, m.position.y, m.position.z], [0, 0, 1], sz.w, sz.h, 50, aspect, 1.0);
  }

  update(dt: number, _t: number): void {
    this.museum.update(dt);
  }

  private buildRoom(): void {
    const wallMat = new THREE.MeshStandardMaterial({ color: '#d9cdb6', roughness: 0.92 });
    const floorMat = new THREE.MeshStandardMaterial({ map: oakTexture(), roughness: 0.42, metalness: 0.0, envMapIntensity: 0.8 });
    // the ceiling only sees floor bounce from the hemisphere light: give it its own soft glow
    const ceilMat = new THREE.MeshStandardMaterial({ color: '#efe9de', roughness: 1, emissive: '#cfc6b6', emissiveIntensity: 0.55 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), floorMat);
    floor.rotation.x = -Math.PI / 2;
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), ceilMat);
    ceil.rotation.x = Math.PI / 2; ceil.position.y = ROOM.h;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.h), wallMat);
    back.position.set(0, ROOM.h / 2, BACK_Z);
    // the front wall, with the doorway from the lobby, belongs to the museum
    const left = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.d, ROOM.h), wallMat);
    left.rotation.y = Math.PI / 2; left.position.set(-ROOM.w / 2, ROOM.h / 2, 0);
    const right = left.clone(); right.rotation.y = -Math.PI / 2; right.position.x = ROOM.w / 2;
    // skirting board
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(ROOM.w, 0.16, 0.03), new THREE.MeshStandardMaterial({ color: '#3b2a1d', roughness: 0.5 }));
    skirt.position.set(0, 0.08, BACK_Z + 0.015);
    // skylight: a glowing panel recessed in the ceiling
    const skylight = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w * 0.62, ROOM.d * 0.42), new THREE.MeshBasicMaterial({ color: '#fffaf0' }));
    skylight.rotation.x = Math.PI / 2;
    skylight.position.set(0, ROOM.h - 0.01, -0.3);
    const rimMat = new THREE.MeshStandardMaterial({ color: '#e4dccd', roughness: 0.8, emissive: '#b8ad9a', emissiveIntensity: 0.4 });
    const sw = ROOM.w * 0.62, sd = ROOM.d * 0.42;
    for (const [w, d, x, z] of [[sw + 0.3, 0.15, 0, -0.3 - sd / 2], [sw + 0.3, 0.15, 0, -0.3 + sd / 2], [0.15, sd, -sw / 2, -0.3], [0.15, sd, sw / 2, -0.3]]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, d), rimMat);
      bar.position.set(x, ROOM.h - 0.09, z);
      this.scene.add(bar);
    }
    this.scene.add(skylight);
    // a plain bench until the V2Fun one arrives (it loads in the background, never blocking the gallery)
    const bench = new THREE.Group();
    bench.name = 'bench';
    const wood = new THREE.MeshStandardMaterial({ color: '#4a3020', roughness: 0.5 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.55), wood); seat.position.y = 0.45;
    for (const x of [-0.95, 0.95]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.5), wood); leg.position.set(x, 0.225, 0); bench.add(leg); }
    bench.add(seat);
    bench.position.set(0, 0, 0.9);
    this.scene.add(floor, ceil, back, left, right, skirt, bench);
    void loadManifest()
      .then((m) => (m.gallery?.bench ? loadGLB(m.gallery.bench.url) : null))
      .then((g) => {
        if (!g) return;
        const v2fun = fitToLength(g.scene, 2.2);
        matte(v2fun, 0.15);
        bench.clear();
        bench.add(v2fun);
      })
      .catch(() => { /* keep the plain bench */ });
  }

  private buildPainting(id: WorldId, renderer: THREE.WebGLRenderer): void {
    const sz = SIZE[id];
    const tex = new THREE.TextureLoader().load(url(WORLD_INFO[id].painting), () => { this.loaded[id] = true; });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.12 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sz.w, sz.h), mat);
    mesh.name = `painting:${id}`;
    mesh.userData.worldId = id;
    mesh.position.set(X[id], PAINT_Y, BACK_Z + 0.06);
    this.paintingMeshes[id] = mesh;
    this.loaded[id] = false;

    // frame: four bevelled bars
    const fw = 0.09, fd = 0.07;
    const gold = new THREE.MeshStandardMaterial({ color: '#8a6a32', metalness: 0.75, roughness: 0.38 });
    const frame = new THREE.Group();
    frame.name = `frame:${id}`;
    const bars: [number, number, number, number][] = [
      [0, sz.h / 2 + fw / 2, sz.w + fw * 2, fw], [0, -sz.h / 2 - fw / 2, sz.w + fw * 2, fw],
      [-sz.w / 2 - fw / 2, 0, fw, sz.h], [sz.w / 2 + fw / 2, 0, fw, sz.h],
    ];
    for (const [x, y, w, h] of bars) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, fd), gold);
      b.position.set(x, y, 0);
      frame.add(b);
    }
    frame.position.set(X[id], PAINT_Y, BACK_Z + 0.05);

    // spotlight from the ceiling
    const spot = new THREE.SpotLight('#ffe2b8', 38, 9, 0.42, 0.55, 1.6);
    spot.position.set(X[id], ROOM.h - 0.1, BACK_Z + 2.4);
    spot.target.position.set(X[id], PAINT_Y, BACK_Z);

    // placard to the right of the painting
    const placard = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.21), new THREE.MeshStandardMaterial({ map: placardTexture(id), roughness: 0.9, emissive: '#ffffff', emissiveMap: placardTexture(id), emissiveIntensity: 0.15 }));
    placard.position.set(X[id] + sz.w / 2 + 0.42, 1.25, BACK_Z + 0.02);

    // big lettering on the wall above the frame
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), new THREE.MeshBasicMaterial({ map: titleTexture(id), transparent: true, depthWrite: false }));
    board.name = `title:${id}`;
    board.position.set(X[id], PAINT_Y + sz.h / 2 + 0.62, BACK_Z + 0.02);

    this.scene.add(mesh, frame, spot, spot.target, placard, board);
  }
}
