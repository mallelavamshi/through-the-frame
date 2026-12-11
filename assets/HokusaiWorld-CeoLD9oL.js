import{B as e,C as t,H as n,L as r,N as i,O as a,R as o,T as s,V as c,Y as l,_ as u,_t as d,a as f,c as p,et as m,g as h,gt as g,ht as _,i as v,k as y,m as b,nt as x,o as S,p as C,r as w,rt as T,st as E,t as D,v as O,y as k}from"./Character-CSfOEZqd.js";import{f as A}from"./index-CRX9Tb5L.js";import{n as j,r as M}from"./app-CZ4BqLRh.js";var N=[`#16264a`,`#1f4275`,`#3a6c9e`,`#9dbccd`,`#efe8d6`,`#e4d3ad`,`#8e877a`,`#b4ab9b`,`#e2b88f`,`#3b2f2a`];function P(e={}){let n=N.map(e=>new t(e)),r=new M({name:`Ukiyoe`,defines:{NPAL:n.length},uniforms:{tDiffuse:{value:null},resolution:{value:new _(1,1)},palette:{value:n.map(e=>new g(e.r,e.g,e.b))},flatten:{value:e.flatten??.6},lines:{value:e.lines??1}},vertexShader:`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,fragmentShader:`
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
      }`}),i=r.setSize.bind(r);return r.setSize=(e,t)=>{i(e,t),r.uniforms.resolution.value.set(e,t)},[r]}var F=[[1,.15,46,1.1,.9],[.9,-.4,23,.55,1.15],[1,.45,13,.28,1.5],[.7,-.7,7.5,.12,1.9]];function I(e,t,n){let r=0;for(let[i,a,o,s,c]of F){let l=Math.hypot(i,a),u=Math.PI*2/o;r+=s*Math.sin(u*(i/l*e+a/l*t)-n*c)}return r}var L=F.map(([e,t,n,r,i])=>{let a=Math.hypot(e,t);return`h += ${r.toFixed(3)} * sin(${(Math.PI*2/n).toFixed(5)} * dot(p, vec2(${(e/a).toFixed(4)}, ${(t/a).toFixed(4)})) - t * ${i.toFixed(3)});`}).join(`
        `);function R(e=700,t=220,n=new d(0,0,1.35,6.2)){let r=new l(e,e,t,t);r.rotateX(-Math.PI/2);let i=new T({uniforms:{uTime:{value:0},uHole:{value:n}},vertexShader:`
      uniform float uTime;
      varying vec2 vP; varying float vH; varying float vDist;
      float swell(vec2 p, float t) {
        float h = 0.0;
        ${L}
        return h;
      }
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        float h = swell(w.xz, uTime);
        w.y += h;
        vP = w.xz; vH = h;
        vDist = length(w.xz);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,fragmentShader:`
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
        ${L}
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
      }`}),a=new c(r,i);return a.name=`ocean`,a.frustumCulled=!1,a}var z=[[1.05,0],[.62,.06],[.3,.2],[.1,.42],[.04,.64],[.1,.84],[.26,.98],[.46,1],[.64,.93],[.76,.8],[.78,.66],[.7,.56]],B=[[.3,.99],[0,.95],[-.4,.78],[-.9,.48],[-1.5,.18],[-2.2,0]],V=.7;function H(e,t){let n=e.length-1,r=Math.min(n-1e-6,Math.max(0,t*n)),i=Math.floor(r),a=r-i,o=e[Math.max(0,i-1)],s=e[i],c=e[i+1],l=e[Math.min(n,i+2)],u=(e,t,n,r)=>.5*(2*t+(-e+n)*a+(2*e-5*t+4*n-r)*a*a+(-e+3*t-3*n+r)*a*a*a);return[u(o[0],s[0],c[0],l[0]),u(o[1],s[1],c[1],l[1])]}var U={baseX:-30,zNear:-6,zFar:-50,height:e=>1.5+19.5*Math.exp(-(((e+24)/(e>-24?7:10))**2))};function W(e,t,n=U){let r=n.height(t),i=(e-n.baseX)/r,a=H(z,0);if(i>=a[0])return 0;for(let e=1;e<=80;e++){let t=H(z,e/80*.4);if(i>=t[0])return(t[1]+(a[1]-t[1])*(i-t[0])/(a[0]-t[0]))*r;a=t}return a[1]*r}function G(e,t,n,r){let[i,a]=H(e,t),o=Math.max(0,(t-.55)/.45);return[i+n*.55*o*o+r*o*.04,a*(1+r*.02)-n*.6*o*o*o]}function K(){let e=document.createElement(`canvas`);e.width=1024,e.height=256;let t=e.getContext(`2d`),n=3,r=()=>(n=n*16807%0x7fffffff)/0x7fffffff;for(let e=0;e<4;e++){let n=e*256,i=[],a=4+e%3;for(let e=0;e<a;e++){let t=(e/(a-1)-.5)*1.1+.25,o=80+r()*40,s=16+r()*10,c=n+118+(e-a/2)*9,l=238,u=-Math.PI/2+t;for(let e=0;e<=60;e++){let t=e/60,n=(o+s*Math.PI*1.5)/60,r=o/(o+s*Math.PI*1.5);t>r&&(u+=Math.PI*1.5/(60*(1-r))),c+=Math.cos(u)*n,l+=Math.sin(u)*n,i.push([c,l,(1-t)*5.5+1.8])}}for(let[e,n]of[[`#1b2a4a`,1.6],[`#f3efe4`,0]]){t.fillStyle=e;for(let[e,r,a]of i)t.beginPath(),t.arc(e,r,a+n,0,Math.PI*2),t.fill()}}let i=new k(e);return i.colorSpace=m,i}function q(t=U,n=!1){let s=n?90:170,d=n?50:90,f=d+1+24+1,p=new Float32Array((s+1)*f*3),m=new Float32Array((s+1)*f*3),h=[],_=e=>t.zNear+(t.zFar-t.zNear)*(e/s);for(let e=0;e<=s;e++)for(let t=0;t<f;t++){let n=t>d,r=n?(t-d-1)/24:t/d,i=(e*f+t)*3;m[i]=_(e),m[i+1]=r,m[i+2]=+!!n}for(let e=0;e<s;e++)for(let[t,n]of[[0,d],[d+1,24]])for(let r=t;r<t+n;r++){let t=e*f+r,n=(e+1)*f+r;h.push(t,n,t+1,t+1,n,n+1)}let v=new O,y=new u(p,3);y.setUsage(a),v.setAttribute(`position`,y),v.setAttribute(`aWave`,new u(m,3)),v.setIndex(h);let b=new T({uniforms:{uTime:{value:0},uLip:{value:V}},vertexShader:`
      attribute vec3 aWave;
      varying vec3 vW; varying float vH;
      void main() {
        vW = aWave;
        vH = position.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,fragmentShader:`
      uniform float uTime, uLip;
      varying vec3 vW; varying float vH;
      vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
      float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        float z = vW.x, v = vW.y;
        vec3 prussian = lin(vec3(0.09, 0.17, 0.36));
        vec3 mid = lin(vec3(0.2, 0.38, 0.6));
        vec3 pale = lin(vec3(0.6, 0.74, 0.82));
        vec3 foam = lin(vec3(0.95, 0.93, 0.87));
        vec3 ink = lin(vec3(0.07, 0.11, 0.22));
        vec3 col;
        float line = 0.0;
        if (vW.z < 0.5) {
          // the hollow face: dark blue with pale "fingers" of water running up towards the lip
          float s = sin(z * 1.9 + sin(v * 7.0 + z * 0.3) * 1.4 - v * 3.0 + uTime * 0.25);
          col = s > 0.5 ? mid : prussian;
          if (s > 0.82) col = pale;
          line = 1.0 - smoothstep(0.0, 1.5, abs(s - 0.5) / max(fwidth(s), 1e-4));
          // spray dots on the dark water
          vec2 q = vec2(z * 1.4, v * 22.0);
          vec2 g = floor(q), f = fract(q) - 0.5;
          float spray = step(length(f - (vec2(h1(g), h1(g + 5.1)) - 0.5) * 0.5), 0.17) * step(0.6, h1(g + 2.3));
          col = mix(col, foam, spray * smoothstep(0.35, 0.6, v));
          // the lip is foam, with pale blue shadow bands
          float l = smoothstep(uLip - 0.01, uLip + 0.01, v);
          float fb = sin(z * 2.6 + v * 18.0);
          vec3 lip = fb > 0.4 ? pale : foam;
          col = mix(col, lip, l);
          line = max(line * (1.0 - l), (1.0 - smoothstep(0.0, 1.5, abs(v - uLip) / max(fwidth(v), 1e-4))));
          // bottom of the face fades into the sea's mid blue
          col = mix(mid, col, smoothstep(0.0, 0.12, v));
        } else {
          // the back: foam spilling down over pale and mid blue, netted with fine lines
          float s = v + 0.08 * sin(z * 0.9 + v * 9.0);
          col = s < 0.35 ? foam : s < 0.6 ? pale : mid;
          float net = sin(z * 3.0 + v * 30.0) * sin(z * 3.0 - v * 30.0);
          if (s > 0.3 && net > 0.85) col = mix(col, mid, 0.6);
          line = 1.0 - smoothstep(0.0, 1.5, min(abs(s - 0.35), abs(s - 0.6)) / max(fwidth(s), 1e-4));
        }
        col = mix(col, ink, line * 0.85);
        gl_FragColor = vec4(col, 1.0);
      }`,side:2}),x=new c(v,b);x.frustumCulled=!1,x.name=`wave-sheet`;let S=n?50:90,C=new o,w=new l(1,1);C.index=w.index,C.setAttribute(`position`,w.getAttribute(`position`)),C.setAttribute(`uv`,w.getAttribute(`uv`));let E=new Float32Array(S*3),D=new Float32Array(S*4),k=[],A=7,j=()=>(A=A*16807%0x7fffffff)/0x7fffffff;for(let e=0;e<S;e++){let n=0,r=0;do n=t.zNear+(t.zFar-t.zNear)*j(),r++;while(t.height(n)<8+j()*10&&r<20);let i=t.height(n)*(.17+j()*.12);k.push({z:n,v:.86+j()*.14,lift:j()*.05,size:i}),D.set([i,Math.floor(j()*4),(j()-.45)*.7,j()*6.28],e*4)}C.setAttribute(`aOff`,new r(E,3).setUsage(a)),C.setAttribute(`aData`,new r(D,4)),C.instanceCount=S;let M=new T({uniforms:{uMap:{value:K()},uTime:{value:0}},vertexShader:`
      attribute vec3 aOff; attribute vec4 aData;
      uniform float uTime;
      varying vec2 vUv; varying float vVariant;
      void main() {
        vec3 toCam = normalize(cameraPosition - aOff);
        vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
        vec3 up = cross(toCam, right);
        float a = aData.z + sin(uTime * 1.3 + aData.w) * 0.12;
        vec2 p = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * aData.x;
        vec3 wp = aOff + right * p.x + up * p.y;
        vUv = uv; vVariant = aData.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,fragmentShader:`
      uniform sampler2D uMap;
      varying vec2 vUv; varying float vVariant;
      void main() {
        vec4 c = texture2D(uMap, vec2((vUv.x + vVariant) / 4.0, vUv.y));
        if (c.a < 0.5) discard;
        gl_FragColor = vec4(pow(c.rgb, vec3(2.2)), 1.0);
      }`,side:2}),N=new c(C,M);N.frustumCulled=!1,N.name=`wave-claws`;let P=new i;P.name=`great-wave`,P.add(x,N);let F=0,I=0,L=e=>{let n=t.height(e),[r,i]=G(z,.93,F,I);return new g(t.baseX+r*n,i*n,e)};function R(){for(let e=0;e<=s;e++){let n=_(e),r=t.height(n);for(let i=0;i<f;i++){let a=i>d,o=a?(i-d-1)/24:i/d,[s,c]=a?H(B,o):G(z,o,F,I),l=(e*f+i)*3;p[l]=t.baseX+s*r,p[l+1]=c*r,p[l+2]=n}}y.needsUpdate=!0,k.forEach((e,n)=>{let r=t.height(e.z),[i,a]=G(z,e.v,F,I);E.set([t.baseX+i*r+e.lift*r+e.size*.32,a*r+e.lift*r,e.z],n*3)}),C.getAttribute(`aOff`).needsUpdate=!0}return R(),v.computeBoundingSphere(),{mesh:P,update(e){I=Math.sin(e*.35),b.uniforms.uTime.value=e,M.uniforms.uTime.value=e,R()},crest(t){F=e.clamp(t,0,1),R()},lipPoint:L}}function J(e,t,n){return Math.max(I(e,t,n),W(e,t))}var Y=[`boat`,`rower1`,`rower2`,`rower3`],X=new g(-185,0,-760),Z=13,Q=0;function ee(){let e=new T({uniforms:{uFuji:{value:Math.atan2(X.x,-X.z)}},vertexShader:`
      varying vec3 vDir;
      void main() {
        vDir = mat3(modelMatrix) * position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * vDir, 1.0);
        gl_Position = p.xyww;
      }`,fragmentShader:`
      uniform float uFuji;
      varying vec3 vDir;
      vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
      float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(h1(i), h1(i + vec2(1, 0)), u.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), u.x), u.y);
      }
      void main() {
        vec3 d = normalize(vDir);
        float el = asin(clamp(d.y, -1.0, 1.0));
        float az = atan(d.x, -d.z);
        vec3 col = mix(lin(vec3(0.89, 0.83, 0.69)), lin(vec3(0.91, 0.86, 0.74)), smoothstep(0.0, 0.8, el));
        // the dark band is strongest around Fuji and fades upward
        float around = exp(-pow((az - uFuji) / 0.75, 2.0));
        float band = (1.0 - smoothstep(0.0, 0.2, el)) * (0.35 + 0.65 * around);
        col = mix(col, lin(vec3(0.44, 0.42, 0.39)), band * 0.85);
        // soft cream clouds high on the right
        float n = vnoise(vec2(az * 3.0, el * 7.0)) * 0.6 + vnoise(vec2(az * 7.0, el * 14.0)) * 0.4;
        float cloud = smoothstep(0.58, 0.72, n) * smoothstep(0.15, 0.35, el) * smoothstep(-0.2, 0.4, az);
        col = mix(col, lin(vec3(0.96, 0.94, 0.88)), cloud * 0.7);
        gl_FragColor = vec4(col, 1.0);
      }`,side:1,depthWrite:!1}),t=new c(new E(10,48,24),e);return t.frustumCulled=!1,t.renderOrder=-10,t.name=`sky`,t}function te(){let e=new s(150,56,96,8,!0);e.translate(0,28,0);let t=new T({vertexShader:`
      varying vec3 vP;
      void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,fragmentShader:`
      varying vec3 vP;
      vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
      void main() {
        float a = atan(vP.x, vP.z);
        float snowLine = 34.0 + 5.0 * sin(a * 9.0) + 3.0 * sin(a * 23.0 + 1.0);
        vec3 col = vP.y > snowLine ? lin(vec3(0.96, 0.95, 0.9)) : (vP.y > snowLine - 7.0 ? lin(vec3(0.22, 0.33, 0.5)) : lin(vec3(0.13, 0.2, 0.36)));
        float edge = 1.0 - smoothstep(0.0, 1.2, abs(vP.y - snowLine) / max(fwidth(vP.y), 1e-4));
        col = mix(col, lin(vec3(0.07, 0.11, 0.22)), edge);
        gl_FragColor = vec4(col, 1.0);
      }`}),n=new c(e,t);return n.position.copy(X),n.name=`fuji`,n}function $(e,t=0){e.traverse(e=>{let r=e,i=r.material;if(!i||!(`map`in i))return;let a=new n({map:i.map,color:i.color,side:i.side});t>0&&(a.onBeforeCompile=e=>{e.fragmentShader=e.fragmentShader.replace(`#include <map_fragment>`,`#include <map_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.64, 0.45), ${t.toFixed(2)});`)}),r.material=a,i.dispose()})}function ne(e){let t=e.animations.map(e=>e.name.toLowerCase()!==`row`||e.duration<3?e:b.subclip(e,`row`,45,Math.min(96,Math.floor(e.duration*30)),30));return{scene:e.scene,animations:t}}function re(){let e=A.postFx===`cheap`,t=new x,r=ee(),a=new i;a.name=`sea`;let o=R(700,e?120:220),s=q(void 0,e),l=te();a.add(r,o,s.mesh,l),t.add(a),t.add(new C(`#ffffff`,1));let u=new i;u.name=`own-boat`,t.add(u);let d=[],m=[],_=[],b=new i;b.name=`rowers-spot`,u.add(b);let T=new c(new E(4,8,6),new n);T.visible=!1,T.name=`wave-spot`,T.position.copy(s.lipPoint(-24)).add(new g(-4,-8,0));let O=new c(new E(40,8,6),new n);O.visible=!1,O.position.copy(X).add(new g(0,30,0)),a.add(T,O);let k={center:[0,2.2],radius:1.1,eyeHeight:1.5,ground:0,followLift:1.1},M={position:[.2,1.5,3],target:[-6,7,-30],fov:62},N=[{id:`wave`,kind:`note`,title:`Under the Wave off Kanagawa`,body:`The first print in Hokusai's series Thirty-six Views of Mount Fuji, made around 1830–32, when he was about seventy. Its blue is Prussian blue, a synthetic European pigment newly available to Japanese printers; the publisher advertised it for the New Year of 1831.`,object:T,markerScale:3.5,onActivate:()=>j.oneShot(`hk_crash`)},{id:`fuji`,kind:`note`,title:`Fuji, very small`,body:`The series is about the mountain, yet here Fuji is the smallest thing in the picture, framed in the hollow of the wave like another wave far away. Everything moves except it.`,object:O,markerScale:40},{id:`rowers`,kind:`react`,title:`The rowers`,object:b,onActivate:async()=>{await Promise.all(_.map(e=>e.react(`brace`,`row`)))}}];function F(e,t,n,r,i){for(let a=0;a<n;a++){let n=D.fromGLTF(ne(t[a%t.length]));$(n.root),n.play(`row`,{fade:0,pingPong:!0});let o=n.action(`row`);o&&(o.time=a*.83%o.getClip().duration),n.update(.01);let s=v(n.root);n.root.children[0].position.y-=s.min.y,n.root.scale.setScalar(1.05/Math.max(.3,s.max.y-s.min.y));let c=-1.4-Math.floor(a/2)*1.5;n.root.position.set(a%2?.45:-.45,r,c),n.root.rotation.y=Math.PI,e.add(n.root),m.push(n),i&&_.push(n)}}async function L(e){let t=e.get(`boat`),r=[`rower1`,`rower2`,`rower3`].map(t=>e.get(t)).filter(e=>!!e);if(!t)return;let o=()=>{let e=w(t.scene.clone(),Z);$(e,.45),e.rotation.y=Q;let n=new i;return n.add(e),{holder:n,height:v(e).max.y}},s=o(),l=s.height*.3;s.holder.position.y=-l,u.add(s.holder);let p=f(s.holder,[[0,1.2],[0,1.7],[0,2.2],[0,2.7],[0,3.2],[0,-.5],[0,-2]])??s.height*.38-l;F(u,r,4,p,!0),b.position.set(0,p,-2.2);let m=new c(new h(1.6,1,2.6),new n);m.visible=!1,m.position.y=.5,b.add(m),k.eyeHeight=p+1.45,k.ground=p,M.position[1]=k.eyeHeight;for(let[e,t,n]of[[-14,-23,Math.PI/2],[9,-26,1.25]]){let s=o(),c=new i;s.holder.position.y=-l,c.add(s.holder),F(c,r,6,p,!1),a.add(c),d.push({group:c,x:e,z:t,yaw:n})}}let z=null,B=new y;return{id:`hokusai`,scene:t,startPose:M,bounds:k,hotspots:N,toneMapping:7,async load(e){let t=await p(),n=Y.flatMap(e=>{let n=t.hokusai?.[e];return n?[[e,n.url]]:[]}),r=await S(n.map(([,e])=>e),e);await L(new Map(n.map(([e],t)=>[e,r[t]])))},update(e,t){o.material.uniforms.uTime.value=t,s.update(t);let n=I(0,0,t),r=Math.atan2(I(0,-5,t)-I(0,5,t),10),i=Math.atan2(I(1.2,0,t)-I(-1.2,0,t),2.4);a.position.y=-n,B.set(-r*.6,0,-i*.6),a.rotation.copy(B);for(let e of d){let n=J(e.x,e.z,t),r=Math.sin(e.yaw),i=Math.cos(e.yaw),a=J(e.x-r*5,e.z-i*5,t),o=J(e.x+r*5,e.z+i*5,t);e.group.position.set(e.x,n,e.z),e.group.rotation.set(Math.atan2(a-o,10)*.8,e.yaw,0,`YXZ`)}for(let t of m)t.update(e)},passes(){return z??=P({flatten:e?.45:.6})},dispose(){t.traverse(e=>{let t=e;t.geometry?.dispose();let n=Array.isArray(t.material)?t.material:t.material?[t.material]:[];for(let e of n)e.dispose()});for(let e of z??[])e.dispose()},debug:{clip:e=>_[e]?.current??null,rowers:()=>m.length,show:(e,n)=>{let r=t.getObjectByName(e);return r&&(r.visible=n),!!r},crest:e=>s.crest(e)}}}export{re as createHokusaiWorld};