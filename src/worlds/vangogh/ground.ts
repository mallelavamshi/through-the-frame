import * as THREE from 'three';
import { NOISE, STROKES } from './strokes.glsl';

/** The road, as an (x, z) polyline from behind the viewer to the inn. */
export const ROAD: [number, number][] = [
  [-1.4, 18], [-0.3, 9], [0.5, 3.5], [1.7, -1.8], [3.4, -6.2], [5.8, -10.2], [8.6, -14.2],
  [11.6, -18.8], [14.4, -24.2], [17.2, -30.6], [19.8, -37.5], [22, -46],
];
export const ROAD_HALF_WIDTH = 1.75;

/** Distance from (x, z) to the road centre line, with the side (+1 = the walker's left going up the road). */
export function roadInfo(x: number, z: number): { dist: number; side: number; along: number } {
  let best = { dist: Infinity, side: 1, along: 0 };
  let acc = 0;
  for (let i = 0; i < ROAD.length - 1; i++) {
    const [ax, az] = ROAD[i], [bx, bz] = ROAD[i + 1];
    const tx = bx - ax, tz = bz - az;
    const len = Math.hypot(tx, tz);
    const u = Math.max(0, Math.min(1, ((x - ax) * tx + (z - az) * tz) / (len * len)));
    const px = ax + tx * u, pz = az + tz * u;
    const d = Math.hypot(x - px, z - pz);
    if (d < best.dist) best = { dist: d, side: Math.sign((x - px) * (tz / len) + (z - pz) * (-tx / len)) || 1, along: acc + u * len };
    acc += len;
  }
  return best;
}

/** A point on the road `along` metres from its start, offset sideways (+ = left). */
export function roadPoint(along: number, offset = 0): [number, number, number] {
  let acc = 0;
  for (let i = 0; i < ROAD.length - 1; i++) {
    const [ax, az] = ROAD[i], [bx, bz] = ROAD[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (along <= acc + len || i === ROAD.length - 2) {
      const u = Math.min(1, (along - acc) / len);
      const tx = (bx - ax) / len, tz = (bz - az) / len;
      return [ax + (bx - ax) * u + tz * offset, 0, az + (bz - az) * u - tx * offset];
    }
    acc += len;
  }
  return [0, 0, 0];
}

const glslRoad = `vec2 ROAD[${ROAD.length}] = vec2[](${ROAD.map(([x, z]) => `vec2(${x.toFixed(2)}, ${z.toFixed(2)})`).join(', ')});`;

/** Ground plane painted in road-following brush strokes: pale lilac road, green verge, ochre fields. */
export function createGround(lite = false): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(520, 520, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    defines: lite ? { LITE: 1 } : {},
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vP = w.xz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vP;
      ${glslRoad}
      vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
      ${NOISE}
      // road frame at the current pixel; neighbouring stroke centres extrapolate from it
      vec2 gP, gT, gN; float gSD, gAA;
      void roadFrame(vec2 p) {
        float best = 1e9;
        for (int i = 0; i < ${ROAD.length - 1}; i++) {
          vec2 a = ROAD[i], b = ROAD[i + 1];
          vec2 t = b - a; float len = length(t); t /= len;
          float u = clamp(dot(p - a, t), 0.0, len);
          vec2 q = a + t * u;
          float d = length(p - q);
          if (d < best) { best = d; gT = t; gN = vec2(t.y, -t.x); gSD = dot(p - q, gN); }
        }
        gP = p;
      }
      float sdAt(vec2 c) { return gSD + dot(c - gP, gN); }
      vec2 flow(vec2 c) {
        float d = abs(sdAt(c));
        vec2 field = normalize(vec2(0.25 * sin(c.y * 0.6) + 0.35 * (vnoise(c * 0.3) - 0.5), -1.0));
        // on the road, strokes sweep diagonally across it, as in the painting's foreground
        vec2 sweep = normalize(gT + 1.1 * gN);
        return mix(sweep, field, smoothstep(2.2, 4.5, d));
      }
      vec3 paint(vec2 c, float r) {
        float sd = sdAt(c) + (vnoise(c * 1.7) - 0.5) * 0.5;
        float d = abs(sd);
        vec3 col;
        if (d < ${ROAD_HALF_WIDTH.toFixed(2)}) {
          col = r < 0.35 ? lin(vec3(0.85, 0.84, 0.9)) : r < 0.55 ? lin(vec3(0.66, 0.65, 0.76)) : r < 0.7 ? lin(vec3(0.62, 0.77, 0.6)) :
                r < 0.85 ? lin(vec3(0.72, 0.8, 0.88)) : r < 0.94 ? lin(vec3(0.9, 0.88, 0.76)) : lin(vec3(0.5, 0.69, 0.44));
        } else if (sd > 0.0 && d < 2.55) {
          col = r < 0.45 ? lin(vec3(0.18, 0.6, 0.27)) : r < 0.8 ? lin(vec3(0.12, 0.47, 0.22)) : lin(vec3(0.36, 0.69, 0.31));
        } else if (sd > 0.0) {
          col = r < 0.3 ? lin(vec3(0.78, 0.56, 0.1)) : r < 0.55 ? lin(vec3(0.88, 0.69, 0.18)) : r < 0.75 ? lin(vec3(0.64, 0.42, 0.07)) :
                r < 0.9 ? lin(vec3(0.94, 0.81, 0.35)) : lin(vec3(0.42, 0.29, 0.08));
        } else if (d < 3.4) {
          col = r < 0.5 ? lin(vec3(0.55, 0.68, 0.5)) : r < 0.8 ? lin(vec3(0.7, 0.74, 0.62)) : lin(vec3(0.36, 0.55, 0.33));
        } else {
          col = r < 0.4 ? lin(vec3(0.74, 0.6, 0.22)) : r < 0.7 ? lin(vec3(0.6, 0.6, 0.3)) : r < 0.9 ? lin(vec3(0.84, 0.72, 0.36)) : lin(vec3(0.4, 0.5, 0.3));
        }
        // far away the land cools into the blue of the hills
        float far = smoothstep(55.0, 140.0, length(c - vec2(4.0, -12.0)));
        return mix(col, lin(vec3(0.13, 0.22, 0.42)) * (0.85 + 0.3 * r), far);
      }
      float strokeAA(vec2 p) { return gAA; }
      ${STROKES}
      void main() {
        vec2 p = vP;
        roadFrame(p);
        gAA = max(fwidth(p.x), fwidth(p.y)) * 1.2;
        vec3 base = paint(p, 0.5) * 0.88;
        // three stroke sizes; each fades into the one below once it shrinks to a few pixels (no shimmer)
        vec4 s0 = strokes(p, 0.75, 1.7, 0.24, 9.0, 1.0, 0.0);
        vec3 col = mix(base, s0.rgb, s0.a * (1.0 - smoothstep(0.05, 0.2, gAA / 0.75)));
        #ifndef LITE
        vec3 farCol = col;
        vec4 s1 = strokes(p, 0.2, 1.7, 0.24, 2.0, 1.0, 0.0);
        col = mix(col, s1.rgb, s1.a);
        vec4 s2 = strokes(p + vec2(0.05, 0.03), 0.12, 1.6, 0.24, 5.0, 0.7, 0.0);
        col = mix(col, s2.rgb, s2.a);
        col = mix(col, farCol, smoothstep(0.05, 0.2, gAA / 0.2));
        #endif
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'ground';
  return mesh;
}
