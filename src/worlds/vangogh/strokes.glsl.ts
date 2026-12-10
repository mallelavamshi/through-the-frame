/**
 * GLSL brush strokes along a flow field. The including shader must define, before STROKES:
 *   vec2 flow(vec2 p);              // stroke direction at canvas point p (any length)
 *   vec3 paint(vec2 p, float rnd);  // stroke colour for a stroke centred at p (rnd in 0..1)
 *   float strokeAA(vec2 p);         // edge softness in canvas units (≈ one pixel)
 *
 * strokes(p, cell, lenK, widK, seed, density, period) → rgb + coverage; `period` > 0 wraps the
 * canvas horizontally every `period` cells (the sky's azimuth). Each grid cell holds one straight,
 * tapered stroke oriented by flow() at its centre; the 3×3 neighbourhood lets strokes overlap.
 */
export const NOISE = /* glsl */ `
  float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
  vec2 h2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453123); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), u.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }
`;

export const STROKES = /* glsl */ `
  vec4 strokes(vec2 p, float cell, float lenK, float widK, float seed, float density, float period) {
    vec2 g = floor(p / cell);
    float best = -1.0;
    vec2 bestC = vec2(0.0);
    float bestR = 0.0, bestShade = 1.0, cov = 0.0;
    float aa = strokeAA(p);
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 id = g + vec2(float(i), float(j));
        vec2 hid = id;
        if (period > 0.0) hid.x = mod(hid.x, period);
        if (h1(hid * 1.31 + seed) > density) continue;
        vec2 rnd = h2(hid + seed);
        vec2 c = (id + 0.15 + 0.7 * rnd) * cell;
        vec2 d = normalize(flow(c) + 1e-5);
        vec2 q = p - c;
        float a = dot(q, d);
        float b = dot(q, vec2(-d.y, d.x));
        float L = cell * lenK * (0.75 + 0.5 * rnd.x);
        float W = cell * widK * (0.7 + 0.6 * rnd.y);
        float t = clamp(a / L, -1.0, 1.0);
        float w = W * (1.0 - 0.55 * t * t);
        float inside = (1.0 - smoothstep(w - aa, w + aa, abs(b))) * (1.0 - smoothstep(L - aa, L + aa, abs(a)));
        if (inside <= 0.01) continue;
        float z = h1(hid * 1.73 + seed + 0.5);
        if (z > best) {
          best = z;
          bestC = c;
          bestR = h1(hid + seed + 3.1);
          // bristle streaks run along the stroke; the tail is drier (lighter)
          bestShade = 0.9 + 0.12 * sin(b / max(W, 1e-5) * 9.0 + bestR * 6.28) + 0.06 * t;
          cov = inside;
        }
      }
    }
    if (cov <= 0.0) return vec4(0.0);
    return vec4(paint(bestC, bestR) * bestShade, cov);
  }
`;
