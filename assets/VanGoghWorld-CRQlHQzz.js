import{$ as e,A as t,B as n,C as r,E as i,K as a,M as o,N as s,O as c,Q as l,R as u,_ as d,ct as f,h as p,i as m,lt as h,o as g,q as _,r as v,t as y,tt as b,z as x}from"./fit-ZG10YleG.js";import{t as S}from"./Character-7Ht8DBcv.js";import{n as C,r as w}from"./app-881HBa0z.js";import{l as T}from"./index-I9LCVghp.js";function E(e,t={}){let n=T.postFx===`full`?Math.max(0,Math.round(e)):0,r=new C({name:`Painterly`,defines:{RADIUS:n},uniforms:{tDiffuse:{value:null},resolution:{value:new f(1,1)},grain:{value:t.grain??.06},edge:{value:0},saturation:{value:t.saturation??1.1}},vertexShader:`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,fragmentShader:`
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
      }`}),i=r.setSize.bind(r);return r.setSize=(e,t)=>{i(e,t),r.uniforms.resolution.value.set(e,t)},r}var D=`
  float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
  vec2 h2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453123); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), u.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }
`,O=`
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
`,k={star:new f(-.42,.56),star2:new f(-.98,.3),moon:new f(.4,.66)};function A(e){return new h(Math.sin(e.x)*Math.cos(e.y),Math.sin(e.y),-Math.cos(e.x)*Math.cos(e.y))}var j=Math.PI*2,M=300,N=420,P=560;function F(t=!1){let n=new e({defines:t?{LITE:1}:{},uniforms:{uTime:{value:0},uStar:{value:k.star},uStar2:{value:k.star2},uMoon:{value:k.moon}},vertexShader:`
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = p.xyww;
      }`,fragmentShader:`
      #define PI 3.14159265
      uniform float uTime;
      uniform vec2 uStar, uStar2, uMoon;
      varying vec3 vDir;
      float gAA;
      vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
      ${D}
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
      ${O}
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
        vec4 s1 = strokes(q, ${(j/M).toFixed(6)}, 1.45, 0.27, 1.0, 1.0, ${M}.0);
        col = mix(col, s1.rgb, s1.a);
        #ifndef LITE
        vec4 s2 = strokes(q + vec2(0.011, 0.006), ${(j/N).toFixed(6)}, 1.4, 0.26, 7.0, 0.9, ${N}.0);
        col = mix(col, s2.rgb, s2.a);
        vec4 s3 = strokes(q + vec2(0.004, 0.009), ${(j/P).toFixed(6)}, 1.35, 0.25, 13.0, 0.6, ${P}.0);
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
      }`,side:1,depthWrite:!1}),r=new x(new b(10,64,32),n);return r.frustumCulled=!1,r.renderOrder=-10,r.name=`sky`,r}var I=[[-1.4,18],[-.3,9],[.5,3.5],[1.7,-1.8],[3.4,-6.2],[5.8,-10.2],[8.6,-14.2],[11.6,-18.8],[14.4,-24.2],[17.2,-30.6],[19.8,-37.5],[22,-46]],L=1.75;function R(e,t){let n={dist:1/0,side:1,along:0},r=0;for(let i=0;i<I.length-1;i++){let[a,o]=I[i],[s,c]=I[i+1],l=s-a,u=c-o,d=Math.hypot(l,u),f=Math.max(0,Math.min(1,((e-a)*l+(t-o)*u)/(d*d))),p=a+l*f,m=o+u*f,h=Math.hypot(e-p,t-m);h<n.dist&&(n={dist:h,side:Math.sign((e-p)*(u/d)+(t-m)*(-l/d))||1,along:r+f*d}),r+=d}return n}function z(e,t=0){let n=0;for(let r=0;r<I.length-1;r++){let[i,a]=I[r],[o,s]=I[r+1],c=Math.hypot(o-i,s-a);if(e<=n+c||r===I.length-2){let r=Math.min(1,(e-n)/c),l=(o-i)/c,u=(s-a)/c;return[i+(o-i)*r+u*t,0,a+(s-a)*r-l*t]}n+=c}return[0,0,0]}var B=`vec2 ROAD[${I.length}] = vec2[](${I.map(([e,t])=>`vec2(${e.toFixed(2)}, ${t.toFixed(2)})`).join(`, `)});`;function V(t=!1){let n=new a(520,520,1,1);n.rotateX(-Math.PI/2);let r=new e({defines:t?{LITE:1}:{},uniforms:{uTime:{value:0}},vertexShader:`
      varying vec2 vP;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vP = w.xz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,fragmentShader:`
      varying vec2 vP;
      ${B}
      vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
      ${D}
      // road frame at the current pixel; neighbouring stroke centres extrapolate from it
      vec2 gP, gT, gN; float gSD, gAA;
      void roadFrame(vec2 p) {
        float best = 1e9;
        for (int i = 0; i < ${I.length-1}; i++) {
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
        if (d < ${L.toFixed(2)}) {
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
      ${O}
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
      }`}),i=new x(n,r);return i.name=`ground`,i}function H(e){let t=e>>>0;return()=>{t=t+0x6d2b79f5>>>0;let e=Math.imul(t^t>>>15,1|t);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}function U(t=24e3){let n=H(1890),r=[],i=[],c=[],l=[],u=0;for(let e=0;u<t&&e<t*40;e++){let e=-42+n()*72,t=-48+n()*66,{dist:a,side:o}=R(e,t),s=o>0;if(a<(s?2.7:3.6))continue;let d=Math.hypot(e-.5,t-3),f=(s?1:.18)*Math.exp(-d/26)*(d<1.5?0:1);if(n()>f)continue;r.push(e,0,t);let p=s?1+n()*1.15:.6+n()*.6;i.push(.05+n()*.07,p),c.push(n()),l.push((n()-.4)*.9),u++}let d=new s,f=new a(1,1,1,5);f.translate(0,.5,0),d.index=f.index,d.setAttribute(`position`,f.getAttribute(`position`)),d.setAttribute(`aOff`,new o(new Float32Array(r),3)),d.setAttribute(`aSize`,new o(new Float32Array(i),2)),d.setAttribute(`aSeed`,new o(new Float32Array(c),1)),d.setAttribute(`aLean`,new o(new Float32Array(l),1)),d.instanceCount=u;let p=new e({uniforms:{uTime:{value:0}},vertexShader:`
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
      }`,fragmentShader:`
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
      }`,side:2}),m=new x(d,p);return m.frustumCulled=!1,m.name=`canes`,m}function W(t=150){let n=H(7),r=Array.from({length:9},()=>[n()*Math.PI*2,.3+n()*.6,n()]),a=e=>{let t=2.5+9*Math.exp(-(((e+.9)/.7)**2));for(let[n,i,a]of r)t+=2.2*a*Math.exp(-((Math.atan2(Math.sin(e-n),Math.cos(e-n))/(i*.4))**2));return t},o=[],s=[],c=[];for(let e=0;e<=256;e++){let n=e/256*Math.PI*2-Math.PI,r=Math.sin(n)*t,i=-Math.cos(n)*t;o.push(r,-4,i,r,a(n),i),c.push(e/256,0,e/256,1),e<256&&s.push(2*e,2*e+2,2*e+1,2*e+1,2*e+2,2*e+3)}let l=new d;l.setAttribute(`position`,new i(o,3)),l.setAttribute(`uv`,new i(c,2)),l.setIndex(s);let u=new e({vertexShader:`
      varying vec2 vP; varying float vH;
      void main() {
        vP = vec2(uv.x * 220.0, position.y * 0.9);
        vH = uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,fragmentShader:`
      varying vec2 vP; varying float vH;
      vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
      float gAA;
      ${D}
      vec2 flow(vec2 p) { return vec2(1.0, 0.3 * sin(p.x * 0.4 + p.y)); }
      vec3 paint(vec2 c, float r) {
        vec3 col = r < 0.4 ? lin(vec3(0.13, 0.24, 0.55)) : r < 0.7 ? lin(vec3(0.22, 0.36, 0.7)) : r < 0.9 ? lin(vec3(0.09, 0.16, 0.42)) : lin(vec3(0.62, 0.72, 0.84));
        return mix(col, lin(vec3(0.3, 0.42, 0.62)), smoothstep(1.0, 4.0, c.y) * 0.3);
      }
      float strokeAA(vec2 p) { return gAA; }
      ${O}
      void main() {
        gAA = max(fwidth(vP.x), fwidth(vP.y)) * 1.2;
        vec3 col = paint(vP, 0.5);
        vec4 s = strokes(vP, 1.0, 1.4, 0.32, 3.0, 1.0, 220.0);
        col = mix(col, s.rgb, s.a);
        gl_FragColor = vec4(col, 1.0);
      }`,side:2}),f=new x(l,u);return f.name=`hills`,f.frustumCulled=!1,f}var G=[`cypress`,`inn`,`cart`,`horse`,`walker1`,`walker2`],K=new h(.3,1.6,6),q=(e,t)=>R(e,t).along;function J(e){let[t,,n]=z(e+.5),[r,,i]=z(e-.5);return Math.atan2(r-t,i-n)}function Y(e,t){return A(e).multiplyScalar(t).add(K)}function X(){let e=new l,i=T.postFx===`cheap`,a=F(i),o=V(i),s=U(i?7e3:24e3),d=W();e.add(a,o,s,d),e.add(new t(`#a9bdf0`,`#a07a34`,2.3));let h=new r(`#fff0c4`,1.3);h.position.copy(A(k.star)).multiplyScalar(50),e.add(h);let C=[],D=null,O=[a,s,o].map(e=>e.material),j=new c;j.name=`cypress-spot`;let M=new x(new b(14,8,6),new n);M.visible=!1,M.name=`star-spot`,M.position.copy(Y(new f(k.star.x+.02,k.star.y-.17),300));let N=new c;N.name=`wayfarers`,e.add(j,M,N);let P=[{id:`cypress`,kind:`note`,title:`The cypress`,body:`A year before this painting, Van Gogh told his brother Theo that cypresses were always on his mind: as beautiful in line and proportion as an Egyptian obelisk. Here one splits the night in two, the star on its left and the moon on its right.`,object:j,markerScale:.9},{id:`star`,kind:`note`,title:`A star of exaggerated brilliance`,body:`Painted in May 1890, his last canvas at Saint-Rémy. A month later, in an unfinished letter to Gauguin, he described it: a slender crescent moon, one star of exaggerated brilliance, a road lined with tall yellow canes, low blue hills, an old inn with lit windows, a tall dark cypress, and on the road a yellow cart, a white horse and two late travellers.`,object:M,markerScale:16},{id:`wayfarers`,kind:`react`,title:`Two late wayfarers`,object:N,onActivate:async()=>{await Promise.all(C.map(e=>e.react(`wave`,`walk`)))}}];async function I(t){let r=e=>t.get(e),i=r(`cypress`);if(i){let t=y(i.scene,17);w(t),t.position.set(-.6,0,-9.5),t.rotation.y=.4,e.add(t);let r=v(t);j.position.set(-.6,0,-9.5);let a=new x(new p(r.max.x-r.min.x,r.max.y*.42,r.max.z-r.min.z),new n);a.visible=!1,a.position.y=r.max.y*.21,j.add(a);for(let[t,n,r,a]of[[21.5,-29,9,1.2],[24.5,-27,7.5,2.6],[18.5,-31.5,8,4.1],[26.5,-31,10,.3]]){let o=y(i.scene.clone(),r);o.position.set(t,0,n),o.rotation.y=a,e.add(o)}}let a=r(`inn`);if(a){let t=y(a.scene,6.5);w(t),t.position.set(19.5,0,-24.5),t.rotation.y=-.9,e.add(t);let n=new _(`#ffae4a`,60,18,2);n.position.set(18,2,-21.5),e.add(n)}let o=q(8.6,-14.2),s=J(o),l=r(`cart`);if(l){let t=y(l.scene,2.1);w(t),t.position.set(...z(o,-.5)),t.rotation.y=s+Math.PI/2,e.add(t)}let u=r(`horse`);if(u){let t=y(u.scene,2);w(t);let n=new c;n.add(t),n.position.set(...z(o-2.9,-.5)),n.rotation.y=s+Math.PI/2,e.add(n),D=t}for(let[e,t]of[`walker1`,`walker2`].entries()){let n=r(t);if(!n)continue;let i=S.fromGLTF(n);w(i.root),i.play(`walk`,{fade:0}),i.update(.01);let a=v(i.root);i.root.children[0].position.y-=a.min.y;let o=a.max.y-a.min.y;o>.5&&i.root.scale.setScalar(1.75/o);let s=e===0?-.45:-1.25,c=q(1.7,-1.8)+9,l=q(1.7,-1.8)-3.5;i.followPath([z(c+e*.4,s),z((c+l)/2,s),z(l+e*.4,s)],1.05,!0),N.add(i.root),C.push(i)}}let L=null,R=null,B={center:[.8,3],radius:6,eyeHeight:1.6};return{id:`vangogh`,scene:e,startPose:{position:K.toArray(),target:[.6,6.2,-10],fov:58},bounds:B,hotspots:P,toneMapping:7,async load(e){let t=await g(),n=G.flatMap(e=>{let n=t.vangogh?.[e];return n?[[e,n.url]]:[]}),r=await m(n.map(([,e])=>e),e);await I(new Map(n.map(([e],t)=>[e,r[t]])))},update(e,t){for(let e of O)e.uniforms.uTime.value=t;for(let t of C)t.update(e);if(L&&R){let e=Math.hypot(R.position.x-B.center[0],R.position.z-B.center[1])/B.radius;L.uniforms.edge.value=u.smoothstep(e,.72,1)}D&&(D.position.y=Math.abs(Math.sin(t*2.2))*.03,D.rotation.x=Math.sin(t*2.2)*.015)},passes(e,t){return R=t,L??=E(3,{grain:.05,saturation:1.12}),[L]},dispose(){e.traverse(e=>{let t=e;t.geometry?.dispose();let n=Array.isArray(t.material)?t.material:t.material?[t.material]:[];for(let e of n)e.dispose()}),L?.dispose()},debug:{show:(t,n)=>{let r=e.getObjectByName(t);return r&&(r.visible=n),!!r},clip:e=>C[e]?.current??null,walkers:()=>C.length,canes:()=>s.geometry.instanceCount,walkerPosition:e=>C[e]?.root.position.toArray()??null,edge:()=>L?.uniforms.edge.value??0}}}export{X as createVanGoghWorld};