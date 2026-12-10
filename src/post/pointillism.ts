import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/**
 * Seurat's dots: the picture is resampled on a hexagonal grid of round dots `dotSize` CSS pixels
 * apart. Each dot takes the colour under its centre, then shifts it a little in hue and value, and
 * now and then flips towards the complementary colour — the eye mixes them back, as on the canvas.
 * Between dots a little of the pale canvas shows through.
 */
export function createPointillismPass(dotSize = 5): ShaderPass {
  const pass = new ShaderPass({
    name: 'Pointillism',
    uniforms: {
      tDiffuse: { value: null },
      resolution: { value: new THREE.Vector2(1, 1) },
      pixelRatio: { value: 1 },
      dotSize: { value: dotSize },
      edge: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform vec2 resolution;
      uniform float pixelRatio, dotSize, edge;
      varying vec2 vUv;
      float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      vec2 h2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
      float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
      vec3 dotColour(vec3 c, vec2 cell) {
        float r = h1(cell + 11.0);
        vec3 j = vec3(h1(cell + 1.3), h1(cell + 2.7), h1(cell + 4.1)) - 0.5;
        // purer than the mixed colour: push away from grey, then jitter hue and value a little
        float l = lum(c);
        c = max(mix(vec3(l), c, 1.6), 0.0);
        c *= 1.0 + j * 0.3;
        c *= 0.92 + 0.16 * h1(cell + 6.6);
        // Seurat's divided colour: tints of sunlight, warm and cool neighbours, and complements
        if (r < 0.12) c = mix(c, vec3(1.0, 0.95, 0.75) * max(l * 2.2, 0.25), 0.4);
        else if (r < 0.24) c *= vec3(1.2, 1.02, 0.75);
        else if (r < 0.36) c *= vec3(0.8, 0.95, 1.3);
        else if (r > 0.9) c = mix(c, max(vec3(l * 2.0) - c, 0.0) + vec3(0.02, 0.0, 0.04), 0.6);
        return c;
      }
      void main() {
        float s = dotSize * pixelRatio;
        vec2 px = vUv * resolution;
        vec2 g = px / s;
        float row = floor(g.y);
        float best = 1e9; vec3 col = vec3(0.0);
        for (int dj = -1; dj <= 1; dj++) {
          float j = row + float(dj);
          float shift = mod(j, 2.0) * 0.5;
          float i0 = floor(g.x - shift);
          for (int di = -1; di <= 1; di++) {
            vec2 cell = vec2(i0 + float(di), j);
            vec2 centre = (cell + vec2(shift, 0.0) + 0.5 + (h2(cell) - 0.5) * 0.35) * s;
            float radius = s * (0.44 + 0.14 * h1(cell + 9.2));
            float d = length(px - centre) / radius;
            if (d < best) {
              best = d;
              col = dotColour(texture2D(tDiffuse, clamp(centre / resolution, 0.0, 1.0)).rgb, cell);
            }
          }
        }
        vec3 under = texture2D(tDiffuse, vUv).rgb;
        // the canvas between dots shows less in the dark passages, where Seurat packed his dots
        vec3 canvas = mix(under * 1.1, vec3(0.86, 0.83, 0.74), 0.35 * clamp(lum(under) * 3.0, 0.15, 1.0));
        float aa = 1.5 / (s * 0.6);
        vec3 c = mix(col, canvas, smoothstep(1.0 - aa, 1.0 + aa, best));
        // the painting's own dotted border, softly, at the screen edges
        vec2 e = min(vUv, 1.0 - vUv);
        c = mix(c, c * vec3(0.75, 0.7, 0.95), edge * (1.0 - smoothstep(0.0, 0.03, min(e.x, e.y))));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const setSize = pass.setSize.bind(pass);
  pass.setSize = (w: number, h: number) => {
    setSize(w, h);
    (pass.uniforms.resolution.value as THREE.Vector2).set(w, h);
  };
  return pass;
}
