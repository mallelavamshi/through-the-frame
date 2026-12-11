import * as THREE from 'three';

/** Swell components travelling roughly +X (towards the boats, like the great wave): [dirX, dirZ, wavelength, amplitude, speed]. */
const SWELLS: [number, number, number, number, number][] = [
  [1, 0.15, 46, 1.1, 0.9],
  [0.9, -0.4, 23, 0.55, 1.15],
  [1, 0.45, 13, 0.28, 1.5],
  [0.7, -0.7, 7.5, 0.12, 1.9],
];

/** Height of the sea surface at (x, z) and time t — the same sum the ocean shader draws. */
export function oceanHeight(x: number, z: number, t: number): number {
  let h = 0;
  for (const [dx, dz, len, amp, speed] of SWELLS) {
    const n = Math.hypot(dx, dz);
    const k = (Math.PI * 2) / len;
    h += amp * Math.sin(k * ((dx / n) * x + (dz / n) * z) - t * speed);
  }
  return h;
}

const glslSwells = SWELLS.map(([dx, dz, len, amp, speed]) => {
  const n = Math.hypot(dx, dz);
  return `h += ${amp.toFixed(3)} * sin(${((Math.PI * 2) / len).toFixed(5)} * dot(p, vec2(${(dx / n).toFixed(4)}, ${(dz / n).toFixed(4)})) - t * ${speed.toFixed(3)});`;
}).join('\n        ');

/**
 * Ukiyo-e sea: flat bands of Prussian blue, indigo and pale blue by height, cream foam on the
 * crests with hooked spray, and carved contour lines between the bands.
 */
/**
 * `hole` (centre x, centre z, half-width, half-length) is an ellipse in world space where the sea is
 * not drawn: your own boat, so swells never wash over its deck.
 */
export function createOcean(size = 700, segments = 220, hole = new THREE.Vector4(0, 0, 1.35, 6.2)): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uHole: { value: hole } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vP; varying float vH; varying float vDist;
      float swell(vec2 p, float t) {
        float h = 0.0;
        ${glslSwells}
        return h;
      }
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        float h = swell(w.xz, uTime);
        w.y += h;
        vP = w.xz; vH = h;
        vDist = length(w.xz);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec4 uHole;
      varying vec2 vP; varying float vH; varying float vDist;
      vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
      float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(h1(i), h1(i + vec2(1, 0)), u.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), u.x), u.y);
      }
      float swell(vec2 p, float t) {
        float h = 0.0;
        ${glslSwells}
        return h;
      }
      // ripples too small for the mesh: they only shape the bands, so the sea is drawn, not faceted
      float ripple(vec2 p, float t) {
        return 0.09 * sin(dot(p, vec2(0.93, 0.37)) * 1.55 - t * 2.3)
             + 0.06 * sin(dot(p, vec2(0.52, -0.85)) * 2.3 - t * 2.9)
             + 0.035 * sin(dot(p, vec2(0.99, -0.12)) * 3.4 - t * 3.6);
      }
      float line(float v, float w) {
        float d = abs(fract(v) - 0.5);
        return 1.0 - smoothstep(w, w + fwidth(v) * 1.2, d);
      }
      void main() {
        vec2 hq = (vP - uHole.xy) / uHole.zw;
        if (dot(hq, hq) < 1.0) discard;
        float near = 1.0 - smoothstep(40.0, 140.0, vDist);
        // the surface height per pixel, not per vertex: smooth, curving bands
        float H = swell(vP, uTime) + ripple(vP, uTime) * near * 0.6;
        float wob = (vnoise(vP * 0.06 + uTime * 0.03) - 0.5) * 0.9;
        float b = H * 0.75 + wob;
        vec3 deep = lin(vec3(0.09, 0.17, 0.36));
        vec3 mid = lin(vec3(0.16, 0.33, 0.56));
        vec3 pale = lin(vec3(0.55, 0.7, 0.8));
        vec3 foam = lin(vec3(0.95, 0.93, 0.87));
        vec3 ink = lin(vec3(0.07, 0.12, 0.24));
        // the foam's lower edge is scalloped into the clawed fingers of the print
        vec2 along = vec2(-0.15, 1.0);
        float claw = pow(abs(sin(dot(vP, along) * 1.9 + vnoise(vP * 0.35) * 2.5)), 2.5);
        float foamAt = 0.72 - 0.16 * claw * near;
        vec3 col = b < -0.35 ? deep : b < 0.25 ? mid : b < foamAt ? pale : foam;
        // pale veins running along the swell fronts and bending over them, as cut into the woodblock
        float phase = dot(vP, vec2(0.989, 0.148)) * 0.55 + H * 1.4 + (vnoise(vP * 0.08) - 0.5) * 1.6;
        float veins = line(phase, 0.06) * smoothstep(0.0, 0.35, vnoise(vP * 0.21 + 3.0)) * near;
        if (b < 0.25) col = mix(col, b < -0.35 ? mid : pale, veins * 0.85);
        // finer dark grain inside the pale band
        float grain = line(phase * 2.0 + 0.25, 0.05) * near;
        if (b >= 0.25 && b < foamAt) col = mix(col, mid, grain * 0.55);
        // carved lines where bands meet
        float edge = 0.0;
        for (int i = 0; i < 3; i++) {
          float level = i == 0 ? -0.35 : i == 1 ? 0.25 : foamAt;
          float d = abs(b - level) / max(fwidth(b), 1e-4);
          edge = max(edge, 1.0 - smoothstep(0.6, 1.6, d));
        }
        col = mix(col, ink, edge * 0.85);
        // foam spray dots over the crests
        vec2 g = floor(vP * 1.6);
        vec2 f = fract(vP * 1.6) - 0.5;
        float dots = step(length(f - (vec2(h1(g), h1(g + 7.3)) - 0.5) * 0.6), 0.12) * step(0.78, h1(g + 3.1));
        col = mix(col, foam, dots * smoothstep(0.1, 0.6, b) * (1.0 - smoothstep(foamAt, foamAt + 0.05, b)));
        // far sea flattens into the deep blue under Fuji
        col = mix(col, lin(vec3(0.16, 0.24, 0.4)), smoothstep(120.0, 320.0, vDist));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'ocean';
  mesh.frustumCulled = false;
  return mesh;
}
