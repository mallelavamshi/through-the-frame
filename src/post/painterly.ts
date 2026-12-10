import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { quality } from '../core/quality';

/**
 * Oil-paint look: generalized Kuwahara filter (8 sectors, polynomial weights — Kyprianidis et al.)
 * that flattens detail into brush-like patches while keeping edges, then canvas weave grain.
 * On cheap quality only the grain runs. Set `uniforms.edge` (0..1) to fade the borders to bare canvas.
 */
export function createPainterlyPass(radius: number, opts: { grain?: number; saturation?: number } = {}): ShaderPass {
  const r = quality.postFx === 'full' ? Math.max(0, Math.round(radius)) : 0;
  const pass = new ShaderPass({
    name: 'Painterly',
    defines: { RADIUS: r },
    uniforms: {
      tDiffuse: { value: null },
      resolution: { value: new THREE.Vector2(1, 1) },
      grain: { value: opts.grain ?? 0.06 },
      edge: { value: 0 },
      saturation: { value: opts.saturation ?? 1.1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform vec2 resolution;
      uniform float grain;
      uniform float saturation;
      uniform float edge;
      varying vec2 vUv;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

      vec3 kuwahara(vec2 uv) {
      #if RADIUS > 0
        const float R = float(RADIUS);
        vec4 m[8];
        vec3 s[8];
        for (int k = 0; k < 8; k++) { m[k] = vec4(0.0); s[k] = vec3(0.0); }
        const float zeta = 2.0 / R;
        const float zeroCross = 0.58;
        float sinZ = sin(zeroCross);
        float eta = (zeta + cos(zeroCross)) / (sinZ * sinZ);
        for (int j = -RADIUS; j <= RADIUS; j++) {
          for (int i = -RADIUS; i <= RADIUS; i++) {
            vec2 v = vec2(float(i), float(j)) / (2.0 * R);
            if (dot(v, v) > 0.25) continue;
            vec3 c = texture2D(tDiffuse, uv + vec2(float(i), float(j)) / resolution).rgb;
            c = min(c, vec3(4.0));
            float w[8];
            float sum = 0.0;
            float vxx = zeta - eta * v.x * v.x;
            float vyy = zeta - eta * v.y * v.y;
            float z;
            z = max(0.0,  v.y + vxx); w[0] = z * z; sum += w[0];
            z = max(0.0, -v.x + vyy); w[2] = z * z; sum += w[2];
            z = max(0.0, -v.y + vxx); w[4] = z * z; sum += w[4];
            z = max(0.0,  v.x + vyy); w[6] = z * z; sum += w[6];
            vec2 d = 0.70710678 * vec2(v.x - v.y, v.x + v.y);
            vxx = zeta - eta * d.x * d.x;
            vyy = zeta - eta * d.y * d.y;
            z = max(0.0,  d.y + vxx); w[1] = z * z; sum += w[1];
            z = max(0.0, -d.x + vyy); w[3] = z * z; sum += w[3];
            z = max(0.0, -d.y + vxx); w[5] = z * z; sum += w[5];
            z = max(0.0,  d.x + vyy); w[7] = z * z; sum += w[7];
            float g = exp(-3.125 * dot(v, v)) / max(sum, 1e-6);
            for (int k = 0; k < 8; k++) {
              float wk = w[k] * g;
              m[k] += vec4(c * wk, wk);
              s[k] += c * c * wk;
            }
          }
        }
        vec4 o = vec4(0.0);
        for (int k = 0; k < 8; k++) {
          if (m[k].w <= 0.0) continue;
          vec3 mean = m[k].rgb / m[k].w;
          vec3 var = abs(s[k] / m[k].w - mean * mean);
          float sigma2 = var.r + var.g + var.b;
          float wk = 1.0 / (1.0 + pow(8000.0 * sigma2, 4.0));
          o += vec4(mean * wk, wk);
        }
        return o.w > 0.0 ? o.rgb / o.w : texture2D(tDiffuse, uv).rgb;
      #else
        return texture2D(tDiffuse, uv).rgb;
      #endif
      }

      void main() {
        vec3 c = kuwahara(vUv);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = max(vec3(0.0), mix(vec3(l), c, saturation));
        // canvas weave: two crossed fine sine gratings plus tooth noise
        vec2 px = vUv * resolution;
        float weave = sin(px.x * 1.9) * sin(px.y * 1.9);
        float tooth = hash(floor(px / 2.0)) - 0.5;
        c *= 1.0 + grain * (0.6 * weave + 0.8 * tooth);
        // near the edge of the walkable area the picture gives way to bare canvas at its borders,
        // with a ragged, brushed boundary
        if (edge > 0.0) {
          vec2 q = vUv * 2.0 - 1.0;
          q.x *= resolution.x / resolution.y;
          float r = length(q) / length(vec2(resolution.x / resolution.y, 1.0));
          float ragged = (hash(floor(px / vec2(26.0, 6.0))) - 0.5) * 0.08;
          float m = smoothstep(1.02 - 0.55 * edge, 1.1 - 0.5 * edge, r + ragged);
          c = mix(c, vec3(0.78, 0.72, 0.6) * (1.0 + 0.6 * grain * tooth), m * edge);
        }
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
