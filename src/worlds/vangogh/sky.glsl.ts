import * as THREE from 'three';
import { NOISE, STROKES } from './strokes.glsl';

/** Sky positions as (azimuth, elevation) in radians; azimuth 0 looks down −Z, positive is to the right. */
export const SKY = {
  star: new THREE.Vector2(-0.42, 0.56),
  star2: new THREE.Vector2(-0.98, 0.3),
  moon: new THREE.Vector2(0.4, 0.66),
};

/** Unit direction for a sky (azimuth, elevation). */
export function skyDir(p: THREE.Vector2): THREE.Vector3 {
  return new THREE.Vector3(Math.sin(p.x) * Math.cos(p.y), Math.sin(p.y), -Math.cos(p.x) * Math.cos(p.y));
}

const TAU = Math.PI * 2;
const N1 = 300, N2 = 420, N3 = 560;

/**
 * `lite` keeps one stroke layer of three, for software renderers and weak GPUs.
 * The swirling night sky of Road with Cypress and Star: brush strokes that orbit a bright star
 * (with a second, smaller one) and a crescent moon, over horizontal currents, gently breathing.
 */
export function createSkyDome(lite = false): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    defines: lite ? { LITE: 1 } : {},
    uniforms: {
      uTime: { value: 0 },
      uStar: { value: SKY.star },
      uStar2: { value: SKY.star2 },
      uMoon: { value: SKY.moon },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      #define PI 3.14159265
      uniform float uTime;
      uniform vec2 uStar, uStar2, uMoon;
      varying vec3 vDir;
      float gAA;
      vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
      ${NOISE}
      vec2 rel(vec2 p, vec2 c) { vec2 d = p - c; d.x = mod(d.x + PI, 2.0 * PI) - PI; return d; }
      vec2 vortex(vec2 p, vec2 c, float R, float k) {
        vec2 d = rel(p, c);
        float r = length(d);
        return k * exp(-r * r / (R * R)) * vec2(-d.y, d.x) / max(r, 1e-3);
      }
      vec2 flow(vec2 p) {
        vec2 f = vec2(1.0, 0.28 * sin(p.x * 3.7 + p.y * 5.0) + 0.18 * sin(p.x * 8.3 - p.y * 2.0));
        f += vortex(p, uStar, 0.42, 3.2) + vortex(p, uStar2, 0.17, 2.0) + vortex(p, uMoon, 0.33, 2.6);
        f += vortex(p, vec2(0.05, 1.05), 0.6, 0.9);
        return f;
      }
      vec3 paint(vec2 c, float rnd) {
        float el = c.y;
        vec3 base = mix(lin(vec3(0.66, 0.76, 0.80)), lin(vec3(0.27, 0.45, 0.76)), smoothstep(0.03, 0.32, el));
        base = mix(base, lin(vec3(0.11, 0.22, 0.58)), smoothstep(0.5, 1.15, el));
        float n = fbm(c * 5.0);
        // whitish currents low on the horizon, strongest on the left
        float low = smoothstep(0.32, 0.08, el) * smoothstep(0.02, 0.1, el) * (0.55 + 0.45 * smoothstep(0.3, -0.6, c.x));
        base = mix(base, lin(vec3(0.84, 0.88, 0.86)), low * smoothstep(0.45, 0.75, n));
        // rings around the star: light and dark blue bands, then yellow-green near the centre
        float rs = length(rel(c, uStar));
        float bs = sin(rs * 44.0 + n * 3.0 - uTime * 0.35);
        float ns = exp(-rs * rs / 0.1);
        vec3 ring = bs > 0.35 ? lin(vec3(0.85, 0.89, 0.93)) : (bs < -0.35 ? lin(vec3(0.17, 0.33, 0.68)) : lin(vec3(0.42, 0.6, 0.84)));
        base = mix(base, ring, ns * 0.8);
        float core = exp(-rs * rs / 0.016);
        base = mix(base, bs > -0.1 ? lin(vec3(0.95, 0.92, 0.55)) : lin(vec3(0.47, 0.76, 0.42)), core);
        float r2 = length(rel(c, uStar2));
        float b2 = sin(r2 * 60.0 + n * 2.0);
        base = mix(base, b2 > 0.0 ? lin(vec3(0.5, 0.78, 0.45)) : lin(vec3(0.92, 0.9, 0.6)), exp(-r2 * r2 / 0.006));
        // the moon sits in a dark-blue whirl
        float rm = length(rel(c, uMoon));
        float bm = sin(rm * 58.0 + n * 2.5 - uTime * 0.25);
        base = mix(base, bm > 0.2 ? lin(vec3(0.24, 0.39, 0.72)) : lin(vec3(0.1, 0.22, 0.6)), exp(-rm * rm / 0.035) * 0.85);
        // each stroke takes a tone of the local colour: mostly itself, some lighter, some deeper, a few accents
        vec3 col;
        if (rnd < 0.42) col = base * (0.88 + 0.3 * rnd);
        else if (rnd < 0.68) col = mix(base, lin(vec3(0.78, 0.86, 0.92)), 0.38);
        else if (rnd < 0.9) col = mix(base, lin(vec3(0.07, 0.17, 0.52)), 0.45);
        else if (rnd < 0.965) col = mix(base, lin(vec3(0.92, 0.94, 0.93)), 0.6);
        else col = mix(base, lin(vec3(0.38, 0.68, 0.48)), 0.55);
        return col;
      }
      float strokeAA(vec2 p) { return gAA; }
      ${STROKES}
      vec2 swirl(vec2 p, vec2 c, float R, float amt) {
        vec2 d = rel(p, c);
        float a = amt * exp(-dot(d, d) / (R * R));
        float s = sin(a), co = cos(a);
        return c + mat2(co, s, -s, co) * d;
      }
      void main() {
        vec3 d = normalize(vDir);
        gAA = length(fwidth(d)) * 1.2;
        vec2 p = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1.0, 1.0)));
        // the whole sky breathes: strokes around the star and moon turn back and forth
        vec2 q = swirl(p, uStar, 0.4, 0.22 * sin(uTime * 0.21));
        q = swirl(q, uMoon, 0.3, -0.18 * sin(uTime * 0.17 + 1.0));
        vec3 col = paint(q, 0.3) * 0.7;
        vec4 s1 = strokes(q, ${(TAU / N1).toFixed(6)}, 1.45, 0.27, 1.0, 1.0, ${N1}.0);
        col = mix(col, s1.rgb, s1.a);
        #ifndef LITE
        vec4 s2 = strokes(q + vec2(0.011, 0.006), ${(TAU / N2).toFixed(6)}, 1.4, 0.26, 7.0, 0.9, ${N2}.0);
        col = mix(col, s2.rgb, s2.a);
        vec4 s3 = strokes(q + vec2(0.004, 0.009), ${(TAU / N3).toFixed(6)}, 1.35, 0.25, 13.0, 0.6, ${N3}.0);
        col = mix(col, s3.rgb, s3.a);
        #endif
        // star: a hot core
        float rs = length(rel(p, uStar));
        col += lin(vec3(1.0, 0.96, 0.7)) * (exp(-rs * rs / 0.0006) * 1.6 + exp(-rs * rs / 0.004) * 0.35);
        float r2 = length(rel(p, uStar2));
        col += lin(vec3(1.0, 0.95, 0.6)) * exp(-r2 * r2 / 0.00025) * 1.4;
        // moon: an orange crescent — inside one circle, outside another shifted up-left
        vec2 dm = rel(p, uMoon);
        float wob = (fbm(p * 40.0) - 0.5) * 0.012;
        float rimA = length(dm) - 0.085 + wob;
        float rimB = length(dm - vec2(-0.032, 0.026)) - 0.082 + wob;
        float cres = (1.0 - smoothstep(-gAA, gAA, rimA)) * smoothstep(-gAA, gAA, rimB);
        float ang = atan(dm.y, dm.x);
        vec3 orange = mix(lin(vec3(0.98, 0.62, 0.12)), lin(vec3(0.99, 0.82, 0.3)), 0.5 + 0.5 * sin(ang * 14.0 + length(dm) * 300.0));
        // the rest of the disc is only a faint orange rim: "a moon without radiance"
        float ring = 1.0 - smoothstep(0.0025, 0.0025 + gAA * 2.0, abs(rimA + 0.003));
        col = mix(col, orange * 0.9, ring * 0.55);
        col = mix(col, orange * 1.25, cres);
        // below the horizon the hills and fields take over
        col = mix(col, lin(vec3(0.1, 0.18, 0.4)), smoothstep(0.0, -0.06, p.y));
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), mat);
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  dome.name = 'sky';
  return dome;
}
