import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/**
 * Seurat's dots: the picture is resampled on a hexagonal grid of small round dots `dotSize` CSS pixels
 * apart. Each dot takes the colour under its centre and shifts it only a little, warmer or cooler,
 * so the surface shimmers without losing the passage's colour. The whole is then graded to the
 * painting's muted palette (tools/seurat-palette.mjs measures how close it is).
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
        // fine flecks that average back to the passage's colour, as on the canvas: most dots are the
        // colour itself, a little lighter or darker; the rest lean orange, blue, violet or sun-yellow
        float r = h1(cell + 11.0);
        float l = lum(c);
        c *= 0.84 + 0.32 * h1(cell + 6.6);
        if (r < 0.14) c *= vec3(1.35, 1.0, 0.6);
        else if (r < 0.28) c *= vec3(0.7, 0.95, 1.45);
        else if (r < 0.36) c *= vec3(1.2, 0.78, 1.3);
        else if (r < 0.46) c = mix(c, vec3(1.0, 0.94, 0.6) * max(l * 1.6, 0.12), 0.3);
        // in the shade he set lighter green and blue dots among the dark ones
        else if (r > 0.84) c += vec3(0.015, 0.045, 0.055) * (1.0 - smoothstep(0.08, 0.3, l));
        return c;
      }
      // the painting's own palette: colour held back, blue-green in the shade, yellow in the sun,
      // and a little of the chalky afternoon haze
      vec3 grade(vec3 c) {
        float l = lum(c);
        c = mix(vec3(l), c, 0.78);
        c = pow(max(c, 0.0), vec3(1.1));
        c *= mix(vec3(1.0), vec3(0.9, 1.02, 1.05), 1.0 - smoothstep(0.05, 0.35, l));
        c *= mix(vec3(1.0), vec3(1.07, 1.03, 0.86), smoothstep(0.25, 0.65, l));
        return mix(c, vec3(0.62, 0.6, 0.54), 0.05);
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
            vec2 centre = (cell + vec2(shift, 0.0) + 0.5 + (h2(cell) - 0.5) * 0.25) * s;
            float radius = s * (0.56 + 0.1 * h1(cell + 9.2));
            float d = length(px - centre) / radius;
            if (d < best) {
              best = d;
              col = dotColour(texture2D(tDiffuse, clamp(centre / resolution, 0.0, 1.0)).rgb, cell);
            }
          }
        }
        vec3 under = texture2D(tDiffuse, vUv).rgb;
        // between dots only a sliver of the ground shows, a shade lighter
        float aa = 1.5 / (s * 0.6);
        vec3 c = mix(col, under * 1.04, smoothstep(1.0 - aa, 1.0 + aa, best));
        c = grade(c);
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
