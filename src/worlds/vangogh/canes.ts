import * as THREE from 'three';
import { roadInfo } from './ground';
import { NOISE, STROKES } from './strokes.glsl';

/** Seeded PRNG so the field looks the same every visit (and in every test). */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * "A road bordered by tall yellow canes": thousands of swaying brush-stroke cards, each turned to
 * face the viewer, leaning like Van Gogh's strokes. Kept off the road and its green verge.
 */
export function createCanes(count = 24000): THREE.Mesh {
  const rand = rng(1890);
  const off: number[] = [], size: number[] = [], seed: number[] = [], lean: number[] = [];
  let n = 0;
  for (let tries = 0; n < count && tries < count * 40; tries++) {
    const x = -42 + rand() * 72, z = -48 + rand() * 66;
    const { dist, side } = roadInfo(x, z);
    const left = side > 0;
    if (dist < (left ? 2.7 : 3.6)) continue;
    // dense on the left of the road (the painting's field), sparse on the right
    const near = Math.hypot(x - 0.5, z - 3);
    const keep = (left ? 1 : 0.18) * Math.exp(-near / 26) * (near < 1.5 ? 0 : 1);
    if (rand() > keep) continue;
    off.push(x, 0, z);
    const tall = left ? 1.0 + rand() * 1.15 : 0.6 + rand() * 0.6;
    size.push(0.05 + rand() * 0.07, tall);
    seed.push(rand());
    lean.push((rand() - 0.4) * 0.9);
    n++;
  }
  const geo = new THREE.InstancedBufferGeometry();
  const base = new THREE.PlaneGeometry(1, 1, 1, 5);
  base.translate(0, 0.5, 0);
  geo.index = base.index;
  geo.setAttribute('position', base.getAttribute('position'));
  geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(new Float32Array(off), 3));
  geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(size), 2));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(seed), 1));
  geo.setAttribute('aLean', new THREE.InstancedBufferAttribute(new Float32Array(lean), 1));
  geo.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 aOff; attribute vec2 aSize; attribute float aSeed; attribute float aLean;
      uniform float uTime;
      varying vec2 vUv; varying float vSeed;
      void main() {
        vec3 toCam = cameraPosition - aOff; toCam.y = 0.0; toCam = normalize(toCam + 1e-5);
        vec3 right = vec3(-toCam.z, 0.0, toCam.x);
        float h = position.y;
        float sway = sin(uTime * 1.3 + aSeed * 6.28 + aOff.x * 0.35 + aOff.z * 0.2) * 0.09 + sin(uTime * 0.55 + aOff.x * 0.12) * 0.07;
        float bend = (aLean + sway) * h * h * aSize.y;
        vec3 wp = aOff + right * (position.x * aSize.x + bend) + vec3(0.0, h * aSize.y, 0.0);
        vUv = vec2(position.x + 0.5, h);
        vSeed = aSeed;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying float vSeed;
      vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
      void main() {
        float taper = 1.0 - pow(vUv.y, 1.6) * 0.9;
        if (abs(vUv.x - 0.5) * 2.0 > taper) discard;
        float r = vSeed;
        vec3 col = r < 0.3 ? lin(vec3(0.95, 0.75, 0.17)) : r < 0.55 ? lin(vec3(0.85, 0.56, 0.1)) : r < 0.72 ? lin(vec3(0.98, 0.86, 0.42)) :
                   r < 0.86 ? lin(vec3(0.7, 0.45, 0.08)) : r < 0.95 ? lin(vec3(0.45, 0.6, 0.22)) : lin(vec3(0.38, 0.22, 0.06));
        col *= 0.86 + 0.16 * sin(vUv.x * 22.0 + r * 40.0);
        col *= mix(0.55, 1.08, smoothstep(0.0, 0.7, vUv.y));
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.name = 'canes';
  return mesh;
}

/** Low blue hills ("the low blue Basses-Alpes") ringing the horizon, highest on the left. */
export function createHills(radius = 150): THREE.Mesh {
  const N = 256;
  const rand = rng(7);
  const bumps = Array.from({ length: 9 }, () => [rand() * Math.PI * 2, 0.3 + rand() * 0.6, rand()]);
  const height = (a: number) => {
    const left = Math.exp(-Math.pow((a + 0.9) / 0.7, 2));
    let h = 2.5 + 9 * left;
    for (const [c, w, k] of bumps) h += 2.2 * k * Math.exp(-Math.pow(Math.atan2(Math.sin(a - c), Math.cos(a - c)) / (w * 0.4), 2));
    return h;
  };
  const pos: number[] = [], idx: number[] = [], uv: number[] = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2 - Math.PI; // azimuth, 0 = −Z
    const x = Math.sin(a) * radius, z = -Math.cos(a) * radius;
    pos.push(x, -4, z, x, height(a), z);
    uv.push(i / N, 0, i / N, 1);
    if (i < N) idx.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec2 vP; varying float vH;
      void main() {
        vP = vec2(uv.x * 220.0, position.y * 0.9);
        vH = uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vP; varying float vH;
      vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
      float gAA;
      ${NOISE}
      vec2 flow(vec2 p) { return vec2(1.0, 0.3 * sin(p.x * 0.4 + p.y)); }
      vec3 paint(vec2 c, float r) {
        vec3 col = r < 0.4 ? lin(vec3(0.13, 0.24, 0.55)) : r < 0.7 ? lin(vec3(0.22, 0.36, 0.7)) : r < 0.9 ? lin(vec3(0.09, 0.16, 0.42)) : lin(vec3(0.62, 0.72, 0.84));
        return mix(col, lin(vec3(0.3, 0.42, 0.62)), smoothstep(1.0, 4.0, c.y) * 0.3);
      }
      float strokeAA(vec2 p) { return gAA; }
      ${STROKES}
      void main() {
        gAA = max(fwidth(vP.x), fwidth(vP.y)) * 1.2;
        vec3 col = paint(vP, 0.5);
        vec4 s = strokes(vP, 1.0, 1.4, 0.32, 3.0, 1.0, 220.0);
        col = mix(col, s.rgb, s.a);
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'hills';
  mesh.frustumCulled = false;
  return mesh;
}
