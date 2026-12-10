import * as THREE from 'three';

/**
 * Cross-section of the great wave in units of its height, travelling towards +x:
 * from the trough up the hollow face, over the crest and out along the lip to the hooked tip.
 */
const FACE: [number, number][] = [
  [1.05, 0], [0.62, 0.06], [0.3, 0.2], [0.1, 0.42], [0.04, 0.64], [0.1, 0.84],
  [0.26, 0.98], [0.46, 1.0], [0.64, 0.93], [0.76, 0.8], [0.78, 0.66], [0.7, 0.56],
];
/** The back of the wave, from just behind the crest down to the sea. */
const BACK: [number, number][] = [[0.3, 0.99], [0.0, 0.95], [-0.4, 0.78], [-0.9, 0.48], [-1.5, 0.18], [-2.2, 0]];
/** Where along FACE (0..1) the lip begins: above this the wave is foam. */
export const LIP_START = 0.7;

/** Catmull-Rom through 2D points at t in 0..1. */
function spline(pts: [number, number][], t: number): [number, number] {
  const n = pts.length - 1;
  const f = Math.min(n - 1e-6, Math.max(0, t * n));
  const i = Math.floor(f), u = f - i;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
  const c = (a: number, b: number, c2: number, d: number) =>
    0.5 * (2 * b + (-a + c2) * u + (2 * a - 5 * b + 4 * c2 - d) * u * u + (-a + 3 * b - 3 * c2 + d) * u * u * u);
  return [c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])];
}

export interface GreatWave {
  mesh: THREE.Group;
  update(t: number): void;
  /** 0 = poised, 1 = the lip has thrown forward and fallen. */
  crest(progress: number): void;
  /** World-space point on the lip at crest-line coordinate z (for hotspots and spray). */
  lipPoint(z: number): THREE.Vector3;
}

export interface WaveShape {
  /** x of the wave's base line (profile x = 0). */
  baseX: number;
  /** Crest line runs along z from zNear to zFar. */
  zNear: number;
  zFar: number;
  /** Height at crest-line coordinate z. */
  height(z: number): number;
}

export const DEFAULT_SHAPE: WaveShape = {
  baseX: -30,
  zNear: -6,
  zFar: -50,
  // a single short peak of water, so you see its profile, as in the print, not a long tube
  height: (z) => 1.5 + 19.5 * Math.exp(-Math.pow((z + 24) / (z > -24 ? 7 : 10), 2)),
};

/**
 * Height of the wave's lower face at world (x, z): sea level in front of the trough, rising up the
 * face towards the hollow. Lets boats sit on the wave (at rest, ignoring the breathing).
 */
export function faceHeight(x: number, z: number, shape: WaveShape = DEFAULT_SHAPE): number {
  const H = shape.height(z);
  const u = (x - shape.baseX) / H;
  let prev = spline(FACE, 0);
  if (u >= prev[0]) return 0;
  // the lower face (v 0..0.4) runs monotonically back towards the hollow
  for (let i = 1; i <= 80; i++) {
    const p = spline(FACE, (i / 80) * 0.4);
    if (u >= p[0]) return (p[1] + ((prev[1] - p[1]) * (u - p[0])) / (prev[0] - p[0])) * H;
    prev = p;
  }
  return prev[1] * H;
}

/** Profile point (x, y) for crest progress c: the lip reaches further and drops as c → 1. */
function profile(pts: [number, number][], v: number, c: number, breathe: number): [number, number] {
  const [x, y] = spline(pts, v);
  const lip = Math.max(0, (v - 0.55) / 0.45);
  const reach = c * 0.55 * lip * lip;
  return [x + reach + breathe * lip * 0.04, y * (1 + breathe * 0.02) - c * 0.6 * lip * lip * lip];
}

function clawTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const g = c.getContext('2d')!;
  let s = 3;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 4; k++) {
    const ox = k * 256;
    const blobs: [number, number, number][] = [];
    // a fan of talons from one root: each rises, leaning forward, then hooks over and down
    const fingers = 4 + (k % 3);
    for (let f = 0; f < fingers; f++) {
      const spread = (f / (fingers - 1) - 0.5) * 1.1 + 0.25;
      const len = 80 + rnd() * 40;
      const r0 = 16 + rnd() * 10;
      let x = ox + 118 + (f - fingers / 2) * 9, y = 238, a = -Math.PI / 2 + spread;
      const steps = 60;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const seg = (len + r0 * Math.PI * 1.5) / steps;
        // straight for the first part, then turn by 1.5π over the curl
        const straight = len / (len + r0 * Math.PI * 1.5);
        if (t > straight) a += (Math.PI * 1.5) / (steps * (1 - straight));
        x += Math.cos(a) * seg;
        y += Math.sin(a) * seg;
        blobs.push([x, y, (1 - t) * 5.5 + 1.8]);
      }
    }
    for (const [fill, extra] of [['#1b2a4a', 1.6], ['#f3efe4', 0]] as const) {
      g.fillStyle = fill;
      for (const [x, y, r] of blobs) { g.beginPath(); g.arc(x, y, r + extra, 0, Math.PI * 2); g.fill(); }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildGreatWave(shape: WaveShape = DEFAULT_SHAPE, lite = false): GreatWave {
  const NU = lite ? 90 : 170, NF = lite ? 50 : 90, NB = 24;
  const rows = NF + 1 + NB + 1;
  const pos = new Float32Array((NU + 1) * rows * 3);
  const uvw = new Float32Array((NU + 1) * rows * 3); // crest-line z, v along path, part (0 face, 1 back)
  const idx: number[] = [];
  const zAt = (i: number) => shape.zNear + (shape.zFar - shape.zNear) * (i / NU);
  for (let i = 0; i <= NU; i++) {
    for (let j = 0; j < rows; j++) {
      const back = j > NF;
      const v = back ? (j - NF - 1) / NB : j / NF;
      const k = (i * rows + j) * 3;
      uvw[k] = zAt(i); uvw[k + 1] = v; uvw[k + 2] = back ? 1 : 0;
    }
  }
  for (let i = 0; i < NU; i++) {
    for (const [start, count] of [[0, NF], [NF + 1, NB]]) {
      for (let j = start; j < start + count; j++) {
        const a = i * rows + j, b = (i + 1) * rows + j;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('aWave', new THREE.BufferAttribute(uvw, 3));
  geo.setIndex(idx);

  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uLip: { value: LIP_START } },
    vertexShader: /* glsl */ `
      attribute vec3 aWave;
      varying vec3 vW; varying float vH;
      void main() {
        vW = aWave;
        vH = position.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uLip;
      varying vec3 vW; varying float vH;
      vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
      float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        float z = vW.x, v = vW.y;
        vec3 prussian = lin(vec3(0.09, 0.17, 0.36));
        vec3 mid = lin(vec3(0.2, 0.38, 0.6));
        vec3 pale = lin(vec3(0.6, 0.74, 0.82));
        vec3 foam = lin(vec3(0.95, 0.93, 0.87));
        vec3 ink = lin(vec3(0.07, 0.11, 0.22));
        vec3 col;
        float line = 0.0;
        if (vW.z < 0.5) {
          // the hollow face: dark blue with pale "fingers" of water running up towards the lip
          float s = sin(z * 1.9 + sin(v * 7.0 + z * 0.3) * 1.4 - v * 3.0 + uTime * 0.25);
          col = s > 0.5 ? mid : prussian;
          if (s > 0.82) col = pale;
          line = 1.0 - smoothstep(0.0, 1.5, abs(s - 0.5) / max(fwidth(s), 1e-4));
          // spray dots on the dark water
          vec2 q = vec2(z * 1.4, v * 22.0);
          vec2 g = floor(q), f = fract(q) - 0.5;
          float spray = step(length(f - (vec2(h1(g), h1(g + 5.1)) - 0.5) * 0.5), 0.17) * step(0.6, h1(g + 2.3));
          col = mix(col, foam, spray * smoothstep(0.35, 0.6, v));
          // the lip is foam, with pale blue shadow bands
          float l = smoothstep(uLip - 0.01, uLip + 0.01, v);
          float fb = sin(z * 2.6 + v * 18.0);
          vec3 lip = fb > 0.4 ? pale : foam;
          col = mix(col, lip, l);
          line = max(line * (1.0 - l), (1.0 - smoothstep(0.0, 1.5, abs(v - uLip) / max(fwidth(v), 1e-4))));
          // bottom of the face fades into the sea's mid blue
          col = mix(mid, col, smoothstep(0.0, 0.12, v));
        } else {
          // the back: foam spilling down over pale and mid blue, netted with fine lines
          float s = v + 0.08 * sin(z * 0.9 + v * 9.0);
          col = s < 0.35 ? foam : s < 0.6 ? pale : mid;
          float net = sin(z * 3.0 + v * 30.0) * sin(z * 3.0 - v * 30.0);
          if (s > 0.3 && net > 0.85) col = mix(col, mid, 0.6);
          line = 1.0 - smoothstep(0.0, 1.5, min(abs(s - 0.35), abs(s - 0.6)) / max(fwidth(s), 1e-4));
        }
        col = mix(col, ink, line * 0.85);
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.DoubleSide,
  });
  const sheet = new THREE.Mesh(geo, mat);
  sheet.frustumCulled = false;
  sheet.name = 'wave-sheet';

  // claws: foam fingers along the lip, several rows deep, turned to face the viewer
  const CLAWS = lite ? 50 : 90;
  const clawGeo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  clawGeo.index = quad.index;
  clawGeo.setAttribute('position', quad.getAttribute('position'));
  clawGeo.setAttribute('uv', quad.getAttribute('uv'));
  const clawOff = new Float32Array(CLAWS * 3);
  const clawData = new Float32Array(CLAWS * 4); // size, variant, rotation, sway phase
  const clawSlots: { z: number; v: number; lift: number; size: number }[] = [];
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let n = 0; n < CLAWS; n++) {
    // crowd the claws where the wave is tall
    let z = 0, tries = 0;
    do { z = shape.zNear + (shape.zFar - shape.zNear) * rand(); tries++; } while (shape.height(z) < 8 + rand() * 10 && tries < 20);
    const H = shape.height(z);
    const size = H * (0.17 + rand() * 0.12);
    clawSlots.push({ z, v: 0.86 + rand() * 0.14, lift: rand() * 0.05, size });
    clawData.set([size, Math.floor(rand() * 4), (rand() - 0.45) * 0.7, rand() * 6.28], n * 4);
  }
  clawGeo.setAttribute('aOff', new THREE.InstancedBufferAttribute(clawOff, 3).setUsage(THREE.DynamicDrawUsage));
  clawGeo.setAttribute('aData', new THREE.InstancedBufferAttribute(clawData, 4));
  clawGeo.instanceCount = CLAWS;
  const clawMat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: clawTexture() }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 aOff; attribute vec4 aData;
      uniform float uTime;
      varying vec2 vUv; varying float vVariant;
      void main() {
        vec3 toCam = normalize(cameraPosition - aOff);
        vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
        vec3 up = cross(toCam, right);
        float a = aData.z + sin(uTime * 1.3 + aData.w) * 0.12;
        vec2 p = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * aData.x;
        vec3 wp = aOff + right * p.x + up * p.y;
        vUv = uv; vVariant = aData.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec2 vUv; varying float vVariant;
      void main() {
        vec4 c = texture2D(uMap, vec2((vUv.x + vVariant) / 4.0, vUv.y));
        if (c.a < 0.5) discard;
        gl_FragColor = vec4(pow(c.rgb, vec3(2.2)), 1.0);
      }`,
    side: THREE.DoubleSide,
  });
  const claws = new THREE.Mesh(clawGeo, clawMat);
  claws.frustumCulled = false;
  claws.name = 'wave-claws';

  const mesh = new THREE.Group();
  mesh.name = 'great-wave';
  mesh.add(sheet, claws);

  let crestP = 0;
  let breathe = 0;
  const lipPoint = (z: number) => {
    const H = shape.height(z);
    const [x, y] = profile(FACE, 0.93, crestP, breathe);
    return new THREE.Vector3(shape.baseX + x * H, y * H, z);
  };

  function rebuild(): void {
    for (let i = 0; i <= NU; i++) {
      const z = zAt(i);
      const H = shape.height(z);
      for (let j = 0; j < rows; j++) {
        const back = j > NF;
        const v = back ? (j - NF - 1) / NB : j / NF;
        const [x, y] = back ? spline(BACK, v) : profile(FACE, v, crestP, breathe);
        const k = (i * rows + j) * 3;
        pos[k] = shape.baseX + x * H; pos[k + 1] = y * H; pos[k + 2] = z;
      }
    }
    posAttr.needsUpdate = true;
    clawSlots.forEach((s, n) => {
      const H = shape.height(s.z);
      const [x, y] = profile(FACE, s.v, crestP, breathe);
      // reach forward off the lip, so the fingers hang in the air in front of it
      clawOff.set([shape.baseX + x * H + s.lift * H + s.size * 0.32, y * H + s.lift * H, s.z], n * 3);
    });
    (clawGeo.getAttribute('aOff') as THREE.InstancedBufferAttribute).needsUpdate = true;
  }
  rebuild();
  geo.computeBoundingSphere();

  return {
    mesh,
    update(t) {
      breathe = Math.sin(t * 0.35);
      mat.uniforms.uTime.value = t;
      clawMat.uniforms.uTime.value = t;
      rebuild();
    },
    crest(progress) { crestP = THREE.MathUtils.clamp(progress, 0, 1); rebuild(); },
    lipPoint,
  };
}
