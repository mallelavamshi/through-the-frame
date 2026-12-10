import{$ as e,B as t,K as n,M as r,N as i,O as a,Q as o,R as s,T as c,X as l,_ as u,ct as d,d as f,g as p,h as m,i as h,lt as g,n as _,o as v,p as y,r as b,tt as x,ut as S,v as C,w,x as T,y as E,z as D}from"./fit-ZG10YleG.js";import{t as O}from"./Character-7Ht8DBcv.js";import{l as k}from"./index-I9LCVghp.js";import{n as A}from"./app-881HBa0z.js";var j=[`#16264a`,`#1f4275`,`#3a6c9e`,`#9dbccd`,`#efe8d6`,`#e4d3ad`,`#8e877a`,`#b4ab9b`,`#e2b88f`,`#3b2f2a`];function M(e={}){let t=j.map(e=>new E(e)),n=new A({name:`Ukiyoe`,defines:{NPAL:t.length},uniforms:{tDiffuse:{value:null},resolution:{value:new d(1,1)},palette:{value:t.map(e=>new g(e.r,e.g,e.b))},flatten:{value:e.flatten??.6},lines:{value:e.lines??1}},vertexShader:`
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
      }`}),r=n.setSize.bind(n);return n.setSize=(e,t)=>{r(e,t),n.uniforms.resolution.value.set(e,t)},[n]}var N=[[1,.15,46,1.1,.9],[.9,-.4,23,.55,1.15],[1,.45,13,.28,1.5],[.7,-.7,7.5,.12,1.9]];function P(e,t,n){let r=0;for(let[i,a,o,s,c]of N){let l=Math.hypot(i,a),u=Math.PI*2/o;r+=s*Math.sin(u*(i/l*e+a/l*t)-n*c)}return r}var F=N.map(([e,t,n,r,i])=>{let a=Math.hypot(e,t);return`h += ${r.toFixed(3)} * sin(${(Math.PI*2/n).toFixed(5)} * dot(p, vec2(${(e/a).toFixed(4)}, ${(t/a).toFixed(4)})) - t * ${i.toFixed(3)});`}).join(`
        `);function I(t=700,r=220,i=new S(0,0,1.35,6.2)){let a=new n(t,t,r,r);a.rotateX(-Math.PI/2);let o=new e({uniforms:{uTime:{value:0},uHole:{value:i}},vertexShader:`
      uniform float uTime;
      varying vec2 vP; varying float vH; varying float vDist;
      float swell(vec2 p, float t) {
        float h = 0.0;
        ${F}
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
      void main() {
        vec2 hq = (vP - uHole.xy) / uHole.zw;
        if (dot(hq, hq) < 1.0) discard;
        // band value: height plus a slow wobble so bands are not perfectly parallel
        float b = vH * 0.75 + (vnoise(vP * 0.06 + uTime * 0.03) - 0.5) * 0.9;
        vec3 deep = lin(vec3(0.11, 0.2, 0.39));
        vec3 mid = lin(vec3(0.18, 0.36, 0.58));
        vec3 pale = lin(vec3(0.55, 0.7, 0.8));
        vec3 foam = lin(vec3(0.95, 0.93, 0.87));
        vec3 col = b < -0.35 ? deep : b < 0.25 ? mid : b < 0.75 ? pale : foam;
        // thin parallel stripes running along each swell, as cut into the woodblock
        float stripe = sin(dot(vP, vec2(0.15, 1.0)) * 1.3 + vH * 3.0);
        if (b > -0.35 && b < 0.75 && stripe > 0.82) col = mix(col, pale, 0.65);
        // carved lines where bands meet
        float edge = 0.0;
        for (int i = 0; i < 3; i++) {
          float level = i == 0 ? -0.35 : i == 1 ? 0.25 : 0.75;
          float d = abs(b - level) / max(fwidth(b), 1e-4);
          edge = max(edge, 1.0 - smoothstep(0.6, 1.6, d));
        }
        col = mix(col, lin(vec3(0.08, 0.13, 0.25)), edge * 0.85);
        // foam spray dots on the crests
        vec2 g = floor(vP * 1.6);
        vec2 f = fract(vP * 1.6) - 0.5;
        float dots = step(length(f - (vec2(h1(g), h1(g + 7.3)) - 0.5) * 0.6), 0.12) * step(0.78, h1(g + 3.1));
        col = mix(col, foam, dots * smoothstep(0.1, 0.6, b) * (1.0 - smoothstep(0.75, 0.8, b)));
        // far sea flattens into the deep blue under Fuji
        col = mix(col, lin(vec3(0.16, 0.24, 0.4)), smoothstep(120.0, 320.0, vDist));
        gl_FragColor = vec4(col, 1.0);
      }`}),s=new D(a,o);return s.name=`ocean`,s.frustumCulled=!1,s}var L=[[1.05,0],[.62,.06],[.3,.2],[.1,.42],[.04,.64],[.1,.84],[.26,.98],[.46,1],[.64,.93],[.76,.8],[.78,.66],[.7,.56]],R=[[.3,.99],[0,.95],[-.4,.78],[-.9,.48],[-1.5,.18],[-2.2,0]],z=.7;function B(e,t){let n=e.length-1,r=Math.min(n-1e-6,Math.max(0,t*n)),i=Math.floor(r),a=r-i,o=e[Math.max(0,i-1)],s=e[i],c=e[i+1],l=e[Math.min(n,i+2)],u=(e,t,n,r)=>.5*(2*t+(-e+n)*a+(2*e-5*t+4*n-r)*a*a+(-e+3*t-3*n+r)*a*a*a);return[u(o[0],s[0],c[0],l[0]),u(o[1],s[1],c[1],l[1])]}var V={baseX:-30,zNear:-6,zFar:-50,height:e=>1.5+19.5*Math.exp(-(((e+24)/(e>-24?7:10))**2))};function H(e,t,n=V){let r=n.height(t),i=(e-n.baseX)/r,a=B(L,0);if(i>=a[0])return 0;for(let e=1;e<=80;e++){let t=B(L,e/80*.4);if(i>=t[0])return(t[1]+(a[1]-t[1])*(i-t[0])/(a[0]-t[0]))*r;a=t}return a[1]*r}function U(e,t,n,r){let[i,a]=B(e,t),o=Math.max(0,(t-.55)/.45);return[i+n*.55*o*o+r*o*.04,a*(1+r*.02)-n*.6*o*o*o]}function W(){let e=document.createElement(`canvas`);e.width=1024,e.height=256;let t=e.getContext(`2d`),n=3,r=()=>(n=n*16807%0x7fffffff)/0x7fffffff;for(let e=0;e<4;e++){let n=e*256,i=[],a=4+e%3;for(let e=0;e<a;e++){let t=(e/(a-1)-.5)*1.1+.25,o=80+r()*40,s=16+r()*10,c=n+118+(e-a/2)*9,l=238,u=-Math.PI/2+t;for(let e=0;e<=60;e++){let t=e/60,n=(o+s*Math.PI*1.5)/60,r=o/(o+s*Math.PI*1.5);t>r&&(u+=Math.PI*1.5/(60*(1-r))),c+=Math.cos(u)*n,l+=Math.sin(u)*n,i.push([c,l,(1-t)*5.5+1.8])}}for(let[e,n]of[[`#1b2a4a`,1.6],[`#f3efe4`,0]]){t.fillStyle=e;for(let[e,r,a]of i)t.beginPath(),t.arc(e,r,a+n,0,Math.PI*2),t.fill()}}let i=new C(e);return i.colorSpace=l,i}function G(t=V,o=!1){let c=o?90:170,l=o?50:90,d=l+1+24+1,f=new Float32Array((c+1)*d*3),m=new Float32Array((c+1)*d*3),h=[],_=e=>t.zNear+(t.zFar-t.zNear)*(e/c);for(let e=0;e<=c;e++)for(let t=0;t<d;t++){let n=t>l,r=n?(t-l-1)/24:t/l,i=(e*d+t)*3;m[i]=_(e),m[i+1]=r,m[i+2]=+!!n}for(let e=0;e<c;e++)for(let[t,n]of[[0,l],[l+1,24]])for(let r=t;r<t+n;r++){let t=e*d+r,n=(e+1)*d+r;h.push(t,n,t+1,t+1,n,n+1)}let v=new u,y=new p(f,3);y.setUsage(w),v.setAttribute(`position`,y),v.setAttribute(`aWave`,new p(m,3)),v.setIndex(h);let b=new e({uniforms:{uTime:{value:0},uLip:{value:z}},vertexShader:`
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
      }`,side:2}),x=new D(v,b);x.frustumCulled=!1,x.name=`wave-sheet`;let S=o?50:90,C=new i,T=new n(1,1);C.index=T.index,C.setAttribute(`position`,T.getAttribute(`position`)),C.setAttribute(`uv`,T.getAttribute(`uv`));let E=new Float32Array(S*3),O=new Float32Array(S*4),k=[],A=7,j=()=>(A=A*16807%0x7fffffff)/0x7fffffff;for(let e=0;e<S;e++){let n=0,r=0;do n=t.zNear+(t.zFar-t.zNear)*j(),r++;while(t.height(n)<8+j()*10&&r<20);let i=t.height(n)*(.17+j()*.12);k.push({z:n,v:.86+j()*.14,lift:j()*.05,size:i}),O.set([i,Math.floor(j()*4),(j()-.45)*.7,j()*6.28],e*4)}C.setAttribute(`aOff`,new r(E,3).setUsage(w)),C.setAttribute(`aData`,new r(O,4)),C.instanceCount=S;let M=new e({uniforms:{uMap:{value:W()},uTime:{value:0}},vertexShader:`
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
      }`,side:2}),N=new D(C,M);N.frustumCulled=!1,N.name=`wave-claws`;let P=new a;P.name=`great-wave`,P.add(x,N);let F=0,I=0,H=e=>{let n=t.height(e),[r,i]=U(L,.93,F,I);return new g(t.baseX+r*n,i*n,e)};function G(){for(let e=0;e<=c;e++){let n=_(e),r=t.height(n);for(let i=0;i<d;i++){let a=i>l,o=a?(i-l-1)/24:i/l,[s,c]=a?B(R,o):U(L,o,F,I),u=(e*d+i)*3;f[u]=t.baseX+s*r,f[u+1]=c*r,f[u+2]=n}}y.needsUpdate=!0,k.forEach((e,n)=>{let r=t.height(e.z),[i,a]=U(L,e.v,F,I);E.set([t.baseX+i*r+e.lift*r+e.size*.32,a*r+e.lift*r,e.z],n*3)}),C.getAttribute(`aOff`).needsUpdate=!0}return G(),v.computeBoundingSphere(),{mesh:P,update(e){I=Math.sin(e*.35),b.uniforms.uTime.value=e,M.uniforms.uTime.value=e,G()},crest(e){F=s.clamp(e,0,1),G()},lipPoint:H}}function K(e,t,n){return Math.max(P(e,t,n),H(e,t))}var q=[`boat`,`rower1`,`rower2`,`rower3`],J=new g(-185,0,-760),Y=13,X=0;function Z(){let t=new e({uniforms:{uFuji:{value:Math.atan2(J.x,-J.z)}},vertexShader:`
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
      }`,side:1,depthWrite:!1}),n=new D(new x(10,48,24),t);return n.frustumCulled=!1,n.renderOrder=-10,n.name=`sky`,n}function Q(){let t=new T(150,56,96,8,!0);t.translate(0,28,0);let n=new e({vertexShader:`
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
      }`}),r=new D(t,n);return r.position.copy(J),r.name=`fuji`,r}function $(e,n=0){e.traverse(e=>{let r=e,i=r.material;if(!i||!(`map`in i))return;let a=new t({map:i.map,color:i.color,side:i.side});n>0&&(a.onBeforeCompile=e=>{e.fragmentShader=e.fragmentShader.replace(`#include <map_fragment>`,`#include <map_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.64, 0.45), ${n.toFixed(2)});`)}),r.material=a,i.dispose()})}function ee(e){let t=e.animations.map(e=>e.name.toLowerCase()!==`row`||e.duration<3?e:y.subclip(e,`row`,45,Math.min(96,Math.floor(e.duration*30)),30));return{scene:e.scene,animations:t}}function te(){let e=k.postFx===`cheap`,n=new o,r=Z(),i=new a;i.name=`sea`;let s=I(700,e?120:220),l=G(void 0,e),u=Q();i.add(r,s,l.mesh,u),n.add(i),n.add(new f(`#ffffff`,1));let d=new a;d.name=`own-boat`,n.add(d);let p=[],y=[],S=[],C=new a;C.name=`rowers-spot`,d.add(C);let w=new D(new x(4,8,6),new t);w.visible=!1,w.name=`wave-spot`,w.position.copy(l.lipPoint(-24)).add(new g(-4,-8,0));let T=new D(new x(40,8,6),new t);T.visible=!1,T.position.copy(J).add(new g(0,30,0)),i.add(w,T);let E={center:[0,2.2],radius:1.1,eyeHeight:1.5},A={position:[.2,1.5,3],target:[-6,7,-30],fov:62},j=[{id:`wave`,kind:`note`,title:`Under the Wave off Kanagawa`,body:`The first print in Hokusai's series Thirty-six Views of Mount Fuji, made around 1830–32, when he was about seventy. Its blue is Prussian blue, a synthetic European pigment newly available to Japanese printers; the publisher advertised it for the New Year of 1831.`,object:w,markerScale:3.5},{id:`fuji`,kind:`note`,title:`Fuji, very small`,body:`The series is about the mountain, yet here Fuji is the smallest thing in the picture, framed in the hollow of the wave like another wave far away. Everything moves except it.`,object:T,markerScale:40},{id:`rowers`,kind:`react`,title:`The rowers`,object:C,onActivate:async()=>{await Promise.all(S.map(e=>e.react(`brace`,`row`)))}}];function N(e,t,n,r,i){for(let a=0;a<n;a++){let n=O.fromGLTF(ee(t[a%t.length]));$(n.root),n.play(`row`,{fade:0,pingPong:!0});let o=n.action(`row`);o&&(o.time=a*.83%o.getClip().duration),n.update(.01);let s=b(n.root);n.root.children[0].position.y-=s.min.y,n.root.scale.setScalar(1.05/Math.max(.3,s.max.y-s.min.y));let c=-1.4-Math.floor(a/2)*1.5;n.root.position.set(a%2?.45:-.45,r,c),n.root.rotation.y=Math.PI,e.add(n.root),y.push(n),i&&S.push(n)}}async function F(e){let n=e.get(`boat`),r=[`rower1`,`rower2`,`rower3`].map(t=>e.get(t)).filter(e=>!!e);if(!n)return;let o=()=>{let e=_(n.scene.clone(),Y);$(e,.45),e.rotation.y=X;let t=new a;return t.add(e),{holder:t,height:b(e).max.y}},s=o(),c=s.height*.3,l=s.height*.38-c;s.holder.position.y=-c,d.add(s.holder),N(d,r,4,l,!0),C.position.set(0,l,-2.2);let u=new D(new m(1.6,1,2.6),new t);u.visible=!1,u.position.y=.5,C.add(u),E.eyeHeight=l+1.45,A.position[1]=E.eyeHeight;for(let[e,t,n]of[[-14,-23,Math.PI/2],[9,-26,1.25]]){let s=o(),u=new a;s.holder.position.y=-c,u.add(s.holder),N(u,r,6,l,!1),i.add(u),p.push({group:u,x:e,z:t,yaw:n})}}let L=null,R=new c;return{id:`hokusai`,scene:n,startPose:A,bounds:E,hotspots:j,toneMapping:7,async load(e){let t=await v(),n=q.flatMap(e=>{let n=t.hokusai?.[e];return n?[[e,n.url]]:[]}),r=await h(n.map(([,e])=>e),e);await F(new Map(n.map(([e],t)=>[e,r[t]])))},update(e,t){s.material.uniforms.uTime.value=t,l.update(t);let n=P(0,0,t),r=Math.atan2(P(0,-5,t)-P(0,5,t),10),a=Math.atan2(P(1.2,0,t)-P(-1.2,0,t),2.4);i.position.y=-n,R.set(-r*.6,0,-a*.6),i.rotation.copy(R);for(let e of p){let n=K(e.x,e.z,t),r=Math.sin(e.yaw),i=Math.cos(e.yaw),a=K(e.x-r*5,e.z-i*5,t),o=K(e.x+r*5,e.z+i*5,t);e.group.position.set(e.x,n,e.z),e.group.rotation.set(Math.atan2(a-o,10)*.8,e.yaw,0,`YXZ`)}for(let t of y)t.update(e)},passes(){return L??=M({flatten:e?.45:.6})},dispose(){n.traverse(e=>{let t=e;t.geometry?.dispose();let n=Array.isArray(t.material)?t.material:t.material?[t.material]:[];for(let e of n)e.dispose()});for(let e of L??[])e.dispose()},debug:{clip:e=>S[e]?.current??null,rowers:()=>y.length,show:(e,t)=>{let r=n.getObjectByName(e);return r&&(r.visible=t),!!r},crest:e=>l.crest(e)}}}export{te as createHokusaiWorld};