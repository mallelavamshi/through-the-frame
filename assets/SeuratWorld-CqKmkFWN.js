import{$ as e,A as t,B as n,C as r,D as i,K as a,O as o,Q as s,R as c,S as l,V as u,ct as d,g as f,h as p,i as m,j as h,lt as g,n as _,o as v,r as y,t as b,tt as x,y as S,z as C}from"./fit-ZG10YleG.js";import{t as w}from"./Character-7Ht8DBcv.js";import{n as T,r as E}from"./app-881HBa0z.js";import{l as D}from"./index-I9LCVghp.js";function O(e=5){let t=new T({name:`Pointillism`,uniforms:{tDiffuse:{value:null},resolution:{value:new d(1,1)},pixelRatio:{value:1},dotSize:{value:e},edge:{value:0}},vertexShader:`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,fragmentShader:`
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
      }`}),n=t.setSize.bind(t);return t.setSize=(e,r)=>{n(e,r),t.uniforms.resolution.value.set(e,r)},t}var k=[`tree1`,`tree2`,`parasol_lady`,`tophat_man`,`fisher`,`girl`,`dog`,`monkey`,`sailboat`],A=-8,j=-.35,M=[[3.2,0,.5],[-2,0,-3.5],[-3,0,-12],[2.5,0,-17],[6.5,0,-9],[5,0,-3],[3.2,0,.5]],N=[[-5.5,-6,15,1],[8,-2,16,2],[11,-12,14,1],[7,-24,15,2],[15,-28,13,1],[-2.5,-24,14,2],[19,-9,15,2],[3,-40,13,1],[-4.5,-45,12,2],[12,-48,14,1],[24,-38,15,1],[-1,-70,13,2],[16,-70,14,1]],P=e=>new S(e);function F(e,t){let n=e.length,r=Math.hypot(e[0][0]-e[n-1][0],e[0][2]-e[n-1][2])<1e-6;return e.map((i,a)=>{let o=e[a>0?a-1:r?n-2:0],s=e[a<n-1?a+1:r?1:n-1],c=s[0]-o[0],l=s[2]-o[2],u=Math.hypot(c,l)||1;return c/=u,l/=u,[i[0]+l*t,i[1],i[2]-c*t]})}function I(e){let t=0;for(let n=1;n<e.length;n++)t+=Math.hypot(e[n][0]-e[n-1][0],e[n][2]-e[n-1][2]);return t}function L(){let t=new e({vertexShader:`
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = p.xyww;
      }`,fragmentShader:`
      varying vec3 vDir;
      vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
      void main() {
        float el = normalize(vDir).y;
        vec3 col = mix(lin(vec3(0.94, 0.93, 0.86)), lin(vec3(0.72, 0.82, 0.93)), smoothstep(0.0, 0.5, el));
        gl_FragColor = vec4(col, 1.0);
      }`,side:1,depthWrite:!1}),n=new C(new x(10,32,16),t);return n.frustumCulled=!1,n.renderOrder=-10,n.name=`sky`,n}function R(){let e=new a(130,240,130,240);e.rotateX(-Math.PI/2),e.translate(57,0,-90);let t=e.getAttribute(`position`),n=new Float32Array(t.count*3),r=P(`#8dae25`),i=P(`#c4c63c`),o=P(`#5c9c32`),s=new S,l=(e,t)=>Math.sin(e*.31+Math.sin(t*.17)*2)*.5+Math.sin(t*.23+e*.11)*.5;for(let e=0;e<t.count;e++){let a=t.getX(e),u=l(a,t.getZ(e))*.5+.5;s.copy(r).lerp(i,c.smoothstep(u,.45,.8)).lerp(o,c.smoothstep(1-u,.7,.95)*.6),s.lerp(P(`#c9c27a`),c.smoothstep(a,-6.4,A)*.7),s.toArray(n,e*3)}e.setAttribute(`color`,new f(n,3));let d=new C(e,new u({vertexColors:!0}));d.receiveShadow=!0,d.name=`lawn`;let p=new C(new a(240,.6),new u({color:`#cfc79a`}));return p.rotation.y=-Math.PI/2,p.position.set(A,j/2,-90),d.add(p),d}function z(){let t=new a(80,400);t.rotateX(-Math.PI/2);let n=new e({uniforms:{uTime:{value:0}},vertexShader:`
      varying vec3 vW;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,fragmentShader:`
      uniform float uTime;
      varying vec3 vW;
      vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
      void main() {
        float r = sin(vW.z * 0.9 + sin(vW.x * 0.35 + uTime * 0.4) * 1.5) * sin(vW.x * 0.12 + uTime * 0.2);
        vec3 col = lin(vec3(0.58, 0.64, 0.84));
        col = mix(col, lin(vec3(0.86, 0.88, 0.94)), smoothstep(0.55, 0.9, r));
        col = mix(col, lin(vec3(0.44, 0.5, 0.74)), smoothstep(-0.55, -0.9, r) * 0.6);
        // the far bank's trees reflected
        col = mix(col, lin(vec3(0.36, 0.5, 0.42)), smoothstep(${(-64).toFixed(1)}, ${(-75).toFixed(1)}, vW.x) * 0.55);
        // haze with distance
        col = mix(col, lin(vec3(0.86, 0.87, 0.84)), smoothstep(60.0, 260.0, length(vW.xz - cameraPosition.xz)) * 0.7);
        gl_FragColor = vec4(col, 1.0);
      }`}),r=new C(t,n);return r.position.set(-45,j,-100),r.name=`water`,r}function B(){let e=new o;e.name=`far-bank`;let t=new C(new p(8,1.2,400),new u({color:`#d8d1b4`}));t.position.set(-82,.25,-100),e.add(t);let n=11,r=()=>(n=n*16807%0x7fffffff)/0x7fffffff,i=new u({color:`#4f7a3e`}),a=new u({color:`#e6e2d4`}),s=new u({color:`#9a8f86`}),c=new h(1,1);for(let t=20;t>-300;t-=7+r()*9){let n=new C(c,i),o=3+r()*4;if(n.scale.set(o,o*(1.1+r()*.5),o),n.position.set(-84-r()*10,o*.9,t),e.add(n),r()<.35){let n=5+r()*6,i=new C(new p(6,n,8+r()*8),a);i.position.set(-87-r()*6,n/2,t-3);let o=new C(new p(6.4,.8,i.geometry.parameters.depth+.4),s);o.position.set(i.position.x,n+.4,i.position.z),e.add(i,o)}}let d=new C(new l(2.4,2.8,22,12),a);return d.position.set(-90,11,-150),e.add(d),e}function V(){let e=D.postFx===`cheap`,a=new s;a.fog=new i(`#dcdccf`,45,280),a.add(L(),R(),z(),B());let l=new r(`#fff1d2`,3.1);l.position.set(-40,26,-38),l.target.position.set(6,0,-14),l.castShadow=!e,l.shadow.mapSize.set(2048,2048),Object.assign(l.shadow.camera,{left:-45,right:45,top:45,bottom:-45,near:1,far:160}),l.shadow.bias=-4e-4,l.shadow.normalBias=.04,a.add(l,l.target,new t(`#b9cdf2`,`#4f7a30`,.95));let u={},d=[],f=null,h=null,x=new C(new p(3,.6,3),new n);x.visible=!1,x.position.set(-4,.3,-9),a.add(x);let S=new o,T=new o,A=new o,P=new o;a.add(S,T,A,P);let V=[{id:`pointillism`,kind:`note`,title:`Painted in dots`,body:`Seurat worked on this nearly ten-foot canvas from 1884 to 1886, after dozens of sketches made on the island. Close up, every figure dissolves into dots and dashes of colour laid side by side, complementary colours next to each other, and the eye mixes them from a distance. Look at the grass here: orange and violet dots hide among the greens.`,object:x,markerScale:.6},{id:`monkey`,kind:`note`,title:`The monkey on a leash`,body:`Seurat returned to the canvas two years after he started it, sharpening silhouettes and adding figures. The monkey was one of those additions, yet it now seems as if the picture was always built around it.`,object:S,markerScale:.35},{id:`couple`,kind:`react`,title:`The strolling couple`,object:T,onActivate:async()=>{await Promise.all([`tophat_man`,`parasol_lady`].map(e=>u[e]?.react(`wave`,`stroll`)))}},{id:`girl`,kind:`react`,title:`The girl in white`,object:A,onActivate:async()=>{await u.girl?.react(`wave`,`skip`)}},{id:`fisher`,kind:`react`,title:`The angler`,object:P,onActivate:async()=>{await u.fisher?.react(`idle`,`fish`)}}];function H(t,n,r,i){if(!t)return null;let o=w.fromGLTF(t);E(o.root,.22),o.root.traverse(t=>{t.castShadow=!e}),o.play(r,{fade:0}),o.update(.01);let s=y(o.root);o.root.children[0].position.y-=s.min.y;let c=s.max.y-s.min.y;return c>.2&&o.root.scale.setScalar(i/c),u[n]=o,a.add(o.root),o}function U(e,t,r){let i=new C(new p(...r),new n);i.visible=!1,i.position.y=r[1]/2,e.add(i),e.userData.follow=t}function W(t){for(let[n,[r,i,o,s]]of N.entries()){let c=t.get(s===1?`tree1`:`tree2`);if(!c)continue;let l=b(c.scene.clone(),o);E(l,.34),l.traverse(t=>{t.castShadow=!e}),l.position.set(r,0,i),l.rotation.y=n*2.4,a.add(l)}let n=H(t.get(`tophat_man`),`tophat_man`,`stroll`,1.78),r=H(t.get(`parasol_lady`),`parasol_lady`,`stroll`,1.68),i=.5;n?.followPath(M,i,!0);let s=F(M,.75);r?.followPath(s,i*(I(s)/I(M)),!0),n&&U(T,n.root,[1.6,1.9,1.6]);let c=H(t.get(`girl`),`girl`,`skip`,1.12);c?.followPath([[-4,0,-18],[-2.5,0,-22],[-1,0,-27]],1.3,!0),c&&U(A,c.root,[.8,1.2,.8]);let l=H(t.get(`fisher`),`fisher`,`fish`,1.66);l&&(l.root.position.set(-7.3,0,-7),l.root.rotation.y=-Math.PI/2,U(P,l.root,[.9,1.8,.9]));let u=t.get(`dog`);if(u){let t=_(u.scene.clone(),.95);E(t,.15),t.traverse(t=>{t.castShadow=!e}),f=new o,f.add(t),f.position.set(-1.4,0,-2.2),a.add(f)}let p=t.get(`monkey`);if(p){let t=b(p.scene.clone(),.5);E(t,.25),t.traverse(t=>{t.castShadow=!e}),h=new o,h.add(t),a.add(h),U(S,h,[.6,.6,.6])}let m=t.get(`sailboat`);if(m)for(let[e,t,n]of[[-34,-26,6.5],[-52,-70,7],[-28,-115,6]]){let r=b(m.scene.clone(),n);E(r,.35),r.position.set(e,j,t),r.rotation.y=Math.PI/2,a.add(r),d.push({obj:r,z0:t,range:6,speed:.04,phase:e})}}let G=null,K=null,q=null,J={center:[.6,1.5],radius:8,eyeHeight:1.6},Y=new g;return{id:`seurat`,scene:a,startPose:{position:[.8,1.6,4.5],target:[-1.5,1.5,-12],fov:55},bounds:J,hotspots:V,toneMapping:7,async load(e){let t=await v(),n=k.flatMap(e=>{let n=t.seurat?.[e];return n?[[e,n.url]]:[]}),r=await m(n.map(([,e])=>e),e);W(new Map(n.map(([e],t)=>[e,r[t]])))},update(e,t){for(let t of Object.values(u))t.update(e);for(let e of[T,A,P,S]){let t=e.userData.follow;t&&e.position.copy(t.getWorldPosition(Y))}let n=u.parasol_lady;if(h&&n){let e=n.root.rotation.y,r=Math.sin(e),i=Math.cos(e);h.position.set(n.root.position.x+r*1+i*.35,Math.abs(Math.sin(t*5.5))*.08,n.root.position.z+i*1-r*.35),h.rotation.y=e}f&&(f.rotation.y=.6+Math.sin(t*.25)*.5,f.rotation.x=.12+Math.sin(t*2.3)*.05,f.position.x=-1.4+Math.sin(t*.25)*.4);for(let e of d)e.obj.position.z=e.z0+Math.sin(t*e.speed+e.phase)*e.range,e.obj.rotation.z=Math.sin(t*.8+e.phase)*.03;if(a.getObjectByName(`water`).material.uniforms.uTime.value=t,G&&(K&&(G.uniforms.pixelRatio.value=K.getPixelRatio()),q)){let e=Math.hypot(q.position.x-J.center[0],q.position.z-J.center[1])/J.radius;G.uniforms.edge.value=c.smoothstep(e,.72,1)}},passes(e,t){return K=e,q=t,G??=O(5),[G]},dispose(){a.traverse(e=>{let t=e;t.geometry?.dispose();let n=Array.isArray(t.material)?t.material:t.material?[t.material]:[];for(let e of n)e.dispose()}),l.shadow.map?.dispose(),G?.dispose()},debug:{clip:e=>u[e]?.current??null,people:()=>Object.keys(u).length,show:(e,t)=>{let n=a.getObjectByName(e);return n&&(n.visible=t),!!n},position:e=>{let t=u[e]?.root.position;return t?[t.x,t.y,t.z]:null}}}}export{V as createSeuratWorld};