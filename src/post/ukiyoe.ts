import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import type { Pass } from 'three/examples/jsm/postprocessing/Pass.js';

/** The print's inks, sRGB. */
const PALETTE = ['#16264a', '#1f4275', '#3a6c9e', '#9dbccd', '#efe8d6', '#e4d3ad', '#8e877a', '#b4ab9b', '#e2b88f', '#3b2f2a'];

/**
 * Woodblock-print look: colours pulled towards the print's few inks, carved indigo outlines where
 * flat colours meet (Sobel on the flattened image), and paper fibre with a warm tint.
 */
export function createUkiyoePasses(opts: { flatten?: number; lines?: number } = {}): Pass[] {
  const pal = PALETTE.map((h) => new THREE.Color(h)); // three converts hex to linear
  const pass = new ShaderPass({
    name: 'Ukiyoe',
    defines: { NPAL: pal.length },
    uniforms: {
      tDiffuse: { value: null },
      resolution: { value: new THREE.Vector2(1, 1) },
      palette: { value: pal.map((c) => new THREE.Vector3(c.r, c.g, c.b)) },
      flatten: { value: opts.flatten ?? 0.6 },
      lines: { value: opts.lines ?? 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform vec2 resolution;
      uniform vec3 palette[NPAL];
      uniform float flatten, lines;
      varying vec2 vUv;
      float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(h1(i), h1(i + vec2(1, 0)), u.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), u.x), u.y);
      }
      // pull a colour towards the nearest ink, strongly when it is already close to one and not
      // at all when it sits between inks, so printed gradients (the sky's bokashi) stay smooth
      vec3 flat3(vec2 uv) {
        vec3 c = texture2D(tDiffuse, uv).rgb;
        vec3 g = sqrt(max(c, 0.0));
        float best = 1e9; vec3 pick = c;
        for (int i = 0; i < NPAL; i++) {
          vec3 d = g - sqrt(palette[i]);
          float e = dot(d * d, vec3(0.3, 0.5, 0.2));
          if (e < best) { best = e; pick = palette[i]; }
        }
        return mix(c, pick, flatten * exp(-best * 900.0));
      }
      float lum(vec3 c) { return dot(sqrt(max(c, 0.0)), vec3(0.3, 0.55, 0.15)); }
      void main() {
        vec2 px = 1.0 / resolution;
        vec3 c = flat3(vUv);
        // Sobel on the flattened picture: outlines only where inks change
        float tl = lum(flat3(vUv + px * vec2(-1, 1))), t = lum(flat3(vUv + px * vec2(0, 1))), tr = lum(flat3(vUv + px * vec2(1, 1)));
        float l = lum(flat3(vUv + px * vec2(-1, 0))), r = lum(flat3(vUv + px * vec2(1, 0)));
        float bl = lum(flat3(vUv + px * vec2(-1, -1))), b = lum(flat3(vUv + px * vec2(0, -1))), br = lum(flat3(vUv + px * vec2(1, -1)));
        float gx = -tl - 2.0 * l - bl + tr + 2.0 * r + br;
        float gy = -bl - 2.0 * b - br + tl + 2.0 * t + tr;
        float edge = smoothstep(0.3, 0.6, length(vec2(gx, gy))) * lines;
        c = mix(c, palette[0] * 0.8, edge * 0.85);
        // paper: long horizontal fibres, tooth, warm tint
        vec2 p = vUv * resolution;
        float fibre = vnoise(vec2(p.x * 0.02, p.y * 0.6)) - 0.5;
        float tooth = h1(floor(p / 2.0)) - 0.5;
        c *= 1.0 + 0.06 * fibre + 0.04 * tooth;
        c *= vec3(1.02, 1.0, 0.96);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const setSize = pass.setSize.bind(pass);
  pass.setSize = (w: number, h: number) => {
    setSize(w, h);
    (pass.uniforms.resolution.value as THREE.Vector2).set(w, h);
  };
  return [pass];
}
