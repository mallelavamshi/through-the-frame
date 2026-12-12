import{E as e,F as t,H as n,M as r,P as i,S as a,T as o,U as s,V as c,W as l,Y as u,_ as d,c as f,g as p,gt as m,ht as h,i as g,j as _,n as v,nt as y,o as b,r as x,rt as S,st as C,t as w,w as T,z as E}from"./Character-oa-gvZuw.js";import{i as D,r as O}from"./app-iPUg-uVR.js";import{f as k}from"./index-BJnawlVd.js";function A(e=5){let t=new O({name:`Pointillism`,uniforms:{tDiffuse:{value:null},resolution:{value:new h(1,1)},pixelRatio:{value:1},dotSize:{value:e},edge:{value:0}},vertexShader:`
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
      }`}),n=t.setSize.bind(t);return t.setSize=(e,r)=>{n(e,r),t.uniforms.resolution.value.set(e,r)},t}var j=[[3.2,0,.5],[-2,0,-3.5],[-3,0,-12],[2.5,0,-17],[6.5,0,-9],[5,0,-3],[3.2,0,.5]];function M(e,t){let n=e.length,r=Math.hypot(e[0][0]-e[n-1][0],e[0][2]-e[n-1][2])<1e-6;return e.map((i,a)=>{let o=e[a>0?a-1:r?n-2:0],s=e[a<n-1?a+1:r?1:n-1],c=s[0]-o[0],l=s[2]-o[2],u=Math.hypot(c,l)||1;return c/=u,l/=u,[i[0]+l*t,i[1],i[2]-c*t]})}function N(e){let t=0;for(let n=1;n<e.length;n++)t+=Math.hypot(e[n][0]-e[n-1][0],e[n][2]-e[n-1][2]);return t}var P=`#c8452c`,F=`#ece6d6`,I=`#8576a8`,L=`#2f2b33`,R=`#5c79a8`,z=[[-4,0,-44],[4,0,-40],[12,0,-42]],B=[[-6,0,-52],[2,0,-55],[10,0,-52]],V=-Math.PI/2,H=[{model:`reclining_man`,clip:`recline`,pos:[-5.6,-1.2],rot:-1.3,h:1.75},{model:`tophat_man`,clip:`sit`,pos:[-6.3,-2.6],rot:-1.5,h:1.78},{model:`seated_lady`,clip:`sit`,pos:[-5.4,-3.6],rot:-1.2,h:1.66},{model:`fisher`,clip:`fish`,pos:[-7.2,-15.5],rot:V,h:1.64},{model:`nurse`,clip:`sit`,pos:[-.2,-8.6],rot:Math.PI,h:1.65},{model:`old_lady`,clip:`sit`,pos:[.7,-8.2],rot:3.3,h:1.6,parasol:P},{model:`mother`,clip:`idle`,pos:[2.6,-11.6],rot:.25,h:1.68,parasol:F},{model:`girl`,clip:`idle`,pos:[3.3,-11.3],rot:.1,h:1.1},{model:`seated_lady`,clip:`sit`,pos:[.4,-12.6],rot:.9,h:1.66,parasol:I},{model:`reader`,clip:`sit`,pos:[3.6,-6.4],rot:.5,h:1.66},{model:`tophat_man`,clip:`sit`,pos:[9.2,-4.5],rot:-2,h:1.78},{model:`parasol_lady`,clip:`idle`,pos:[10,-8],rot:-1.7,h:1.68,parasol:L},{model:`soldier`,clip:`idle`,pos:[12.5,-14],rot:-1.8,h:1.76},{model:`soldier`,clip:`idle`,pos:[13.2,-14.6],rot:-1.8,h:1.76},{model:`reader`,clip:`sit`,pos:[10.5,-18],rot:-2.2,h:1.66},{model:`mother`,clip:`stroll`,pos:[11,-24],rot:0,h:1.68,parasol:R,path:[[11,0,-24],[6,0,-28],[1,0,-30]],speed:.5},{model:`horn_player`,clip:`horn`,pos:[-5.6,-23],rot:V,h:1.75},{model:`parasol_lady`,clip:`idle`,pos:[-3.8,-27],rot:.3,h:1.68,parasol:P},{model:`tophat_man`,clip:`idle`,pos:[-3,-27.4],rot:.3,h:1.78},{model:`old_lady`,clip:`sit`,pos:[2,-22],rot:.6,h:1.6,parasol:R},{model:`nurse`,clip:`sit`,pos:[5.2,-24.5],rot:-.4,h:1.65},{model:`girl`,clip:`idle`,pos:[7.4,-21],rot:-.6,h:1.05},{model:`mother`,clip:`idle`,pos:[8.1,-21.5],rot:-.6,h:1.68,parasol:F},{model:`seated_lady`,clip:`sit`,pos:[-1,-32],rot:1.2,h:1.66},{model:`reader`,clip:`sit`,pos:[4,-34],rot:.2,h:1.66},{model:`parasol_lady`,clip:`idle`,pos:[9.5,-31],rot:-.3,h:1.68,parasol:I},{model:`tophat_man`,clip:`idle`,pos:[10.2,-31.3],rot:-.3,h:1.78},{model:`old_lady`,clip:`sit`,pos:[-6.2,-33],rot:-1.3,h:1.6},{model:`girl`,clip:`skip`,pos:[-2,-36],rot:0,h:1.1,path:[[-2,0,-36],[1.5,0,-39],[-1.5,0,-42]],speed:1.1},{model:`mother`,clip:`idle`,pos:[-5.2,-40],rot:.8,h:1.68,parasol:P},{model:`nurse`,clip:`sit`,pos:[13.5,-40],rot:-1,h:1.65},{model:`fisher`,clip:`idle`,pos:[-7.1,-44],rot:V,h:1.64},{model:`reclining_man`,clip:`recline`,pos:[6,-45],rot:2,h:1.75},{model:`soldier`,clip:`stroll`,pos:[-4,-44],rot:0,h:1.76,path:z,speed:.9},{model:`soldier`,clip:`stroll`,pos:[-3.5,-44.7],rot:0,h:1.76,path:M(z,.8),speed:.9*(N(M(z,.8))/N(z))},{model:`parasol_lady`,clip:`stroll`,pos:[-6,-52],rot:0,h:1.68,parasol:F,path:B,speed:.45},{model:`tophat_man`,clip:`stroll`,pos:[-5.6,-52.7],rot:0,h:1.78,path:M(B,.75),speed:.45*(N(M(B,.75))/N(B))}];function U(e){let t=new r,n=new l({color:e,roughness:1,side:2,emissive:e,emissiveIntensity:.25}),i=new c(new T(.52,.26,14,1,!0),n);i.position.y=.13;let a=new c(new o(.011,.011,.95,5),new l({color:`#3a2a1c`,roughness:1}));return a.position.y=-.3,t.add(i,a),t.rotation.set(-.3,0,.18),t}var W={sit:[.68,.88],recline:[.62,.76]};function G(e,t,n,r){let i=.5+.5*Math.sin(n*.22+r);return(e[0]+(e[1]-e[0])*i)*t}var K=class{figures=[];frame=0;time=0;tmp=new m;constructor(e,t,n){for(let r of H){let i=t[r.model];if(!i)continue;let a=w.fromGLTF(i);if(!a.action(r.clip))continue;D(a.root,.22);let o=r.h/Math.max(.2,g(a.root).getSize(this.tmp).y);a.play(r.clip,{fade:0});let s=W[r.clip],c=Math.random()*6.28,l=a.action(r.clip);s?(l.timeScale=0,l.time=G(s,l.getClip().duration,0,c),a.update(0)):a.update(Math.random()*3);let u=!!s,d=g(a.root);a.root.children[0].position.y-=d.min.y,a.root.scale.setScalar(o);let f=Math.hypot(r.pos[0]-n.start[0],r.pos[1]-n.start[1])<30;if(a.root.traverse(e=>{e.castShadow=n.shadows&&f}),r.parasol){let e=U(r.parasol);e.position.set(.24/o,d.max.y-d.min.y+.22/o,0),e.scale.setScalar(1/o),a.root.add(e)}r.path?a.followPath(r.path,r.speed??.6,!0):(a.root.position.set(r.pos[0],0,r.pos[1]),a.root.rotation.y=r.rot),e.add(a.root),this.figures.push({ch:a,acc:0,far:!f,phase:c,hold:s?{action:l,window:s}:null,head:u?a.root.getObjectByName(`Head`)??null:null,spine:u?a.root.getObjectByName(`Spine1`)??null:null})}}update(e,t){this.frame++,this.time+=e;for(let[n,r]of this.figures.entries()){if(r.acc+=e,(t?r.ch.root.position.distanceTo(t)>30:r.far)&&(this.frame+n)%3!=0)continue;r.hold&&(r.hold.action.time=G(r.hold.window,r.hold.action.getClip().duration,this.time,r.phase)),r.ch.update(r.acc),r.acc=0;let i=this.time*.35+r.phase;r.head?.rotateY(.22*Math.sin(i)+.08*Math.sin(i*2.7)),r.spine?.rotateZ(.035*Math.sin(i*.8+1))}}},q=[`tree1`,`tree2`,`parasol_lady`,`tophat_man`,`fisher`,`girl`,`dog`,`monkey`,`sailboat`,`reclining_man`,`seated_lady`,`nurse`,`old_lady`,`soldier`,`horn_player`,`mother`,`reader`],J=-78,Y=-.35,X=[[-5.5,-6,15,1],[11.5,-3.5,16,2],[11,-12,14,1],[7,-24,15,2],[15,-28,13,1],[-2.5,-24,14,2],[19,-9,15,2],[3,-40,13,1],[-4.5,-45,12,2],[12,-48,14,1],[24,-38,15,1],[-1,-70,13,2],[16,-70,14,1]],Z=e=>new a(e);function Q(){let e=new S({vertexShader:`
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
      }`,side:1,depthWrite:!1}),t=new c(new C(10,32,16),e);return t.frustumCulled=!1,t.renderOrder=-10,t.name=`sky`,t}function $(){let e=new u(130,240,130,240);e.rotateX(-Math.PI/2),e.translate(57,0,-90);let t=e.getAttribute(`position`),n=new Float32Array(t.count*3),r=Z(`#8dae25`),i=Z(`#c4c63c`),o=Z(`#5c9c32`),l=new a,f=(e,t)=>Math.sin(e*.31+Math.sin(t*.17)*2)*.5+Math.sin(t*.23+e*.11)*.5;for(let e=0;e<t.count;e++){let a=t.getX(e),s=f(a,t.getZ(e))*.5+.5;l.copy(r).lerp(i,E.smoothstep(s,.45,.8)).lerp(o,E.smoothstep(1-s,.7,.95)*.6),l.lerp(Z(`#c9c27a`),E.smoothstep(a,-6.4,-8)*.7),l.toArray(n,e*3)}e.setAttribute(`color`,new d(n,3));let p=new c(e,new s({vertexColors:!0}));p.receiveShadow=!0,p.name=`lawn`;let m=new c(new u(240,.6),new s({color:`#cfc79a`}));return m.rotation.y=-Math.PI/2,m.position.set(-8,Y/2,-90),p.add(m),p}function ee(){let e=new u(-8-J+10,400);e.rotateX(-Math.PI/2);let t=new S({uniforms:{uTime:{value:0}},vertexShader:`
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
      }`}),n=new c(e,t);return n.position.set((-8+J)/2-2,Y,-100),n.name=`water`,n}function te(){let e=new r;e.name=`far-bank`;let n=new c(new p(8,1.2,400),new s({color:`#d8d1b4`}));n.position.set(-82,.25,-100),e.add(n);let i=11,a=()=>(i=i*16807%0x7fffffff)/0x7fffffff,l=new s({color:`#4f7a3e`}),u=new s({color:`#e6e2d4`}),d=new s({color:`#9a8f86`}),f=new t(1,1);for(let t=20;t>-300;t-=7+a()*9){let n=new c(f,l),r=3+a()*4;if(n.scale.set(r,r*(1.1+a()*.5),r),n.position.set(-84-a()*10,r*.9,t),e.add(n),a()<.35){let n=5+a()*6,r=new c(new p(6,n,8+a()*8),u);r.position.set(-87-a()*6,n/2,t-3);let i=new c(new p(6.4,.8,r.geometry.parameters.depth+.4),d);i.position.set(r.position.x,n+.4,r.position.z),e.add(r,i)}}let m=new c(new o(2.4,2.8,22,12),u);return m.position.set(-90,11,-150),e.add(m),e}function ne(){let t=k.postFx===`cheap`,a=new y;a.fog=new _(`#dcdccf`,45,280),a.add(Q(),$(),ee(),te());let o=new e(`#fff1d2`,3.1);o.position.set(-40,26,-38),o.target.position.set(6,0,-14),o.castShadow=!t,o.shadow.mapSize.set(2048,2048),Object.assign(o.shadow.camera,{left:-45,right:45,top:45,bottom:-45,near:1,far:160}),o.shadow.bias=-4e-4,o.shadow.normalBias=.04,a.add(o,o.target,new i(`#b9cdf2`,`#4f7a30`,.95));let s={},l=[],u=null,d=null,h=new c(new p(3,.6,3),new n);h.visible=!1,h.position.set(-4,.3,-9),a.add(h);let S=new r,C=new r,T=new r,O=new r;a.add(S,C,T,O);let P=[{id:`pointillism`,kind:`note`,title:`Painted in dots`,body:`Seurat worked on this nearly ten-foot canvas from 1884 to 1886, after dozens of sketches made on the island. Close up, every figure dissolves into dots and dashes of colour laid side by side, complementary colours next to each other, and the eye mixes them from a distance. Look at the grass here: orange and violet dots hide among the greens.`,object:h,markerScale:.6},{id:`monkey`,kind:`note`,title:`The monkey on a leash`,body:`Seurat returned to the canvas two years after he started it, sharpening silhouettes and adding figures. The monkey was one of those additions, yet it now seems as if the picture was always built around it.`,object:S,markerScale:.35},{id:`couple`,kind:`react`,title:`The strolling couple`,object:C,onActivate:async()=>{await Promise.all([`tophat_man`,`parasol_lady`].map(e=>s[e]?.react(`wave`,`stroll`)))}},{id:`girl`,kind:`react`,title:`The girl in white`,object:T,onActivate:async()=>{await s.girl?.react(`wave`,`skip`)}},{id:`fisher`,kind:`react`,title:`The angler`,object:O,onActivate:async()=>{await s.fisher?.react(`idle`,`fish`)}}];function F(e,n,r,i){if(!e)return null;let o=w.fromGLTF(e);D(o.root,.22),o.root.traverse(e=>{e.castShadow=!t}),o.play(r,{fade:0}),o.update(.01);let c=g(o.root);o.root.children[0].position.y-=c.min.y;let l=c.max.y-c.min.y;return l>.2&&o.root.scale.setScalar(i/l),s[n]=o,a.add(o.root),o}function I(e,t,r){let i=new c(new p(...r),new n);i.visible=!1,i.position.y=r[1]/2,e.add(i),e.userData.follow=t}function L(e){for(let[n,[r,i,o,s]]of X.entries()){let c=e.get(s===1?`tree1`:`tree2`);if(!c)continue;let l=v(c.scene.clone(),o);D(l,.34),l.traverse(e=>{e.castShadow=!t}),l.position.set(r,0,i),l.rotation.y=n*2.4,a.add(l)}let n=F(e.get(`tophat_man`),`tophat_man`,`stroll`,1.78),i=F(e.get(`parasol_lady`),`parasol_lady`,`stroll`,1.68),o=.5;n?.followPath(j,o,!0);let s=M(j,.75);i?.followPath(s,o*(N(s)/N(j)),!0),n&&I(C,n.root,[1.6,1.9,1.6]);let c=F(e.get(`girl`),`girl`,`skip`,1.12);c?.followPath([[-4,0,-18],[-2.5,0,-22],[-1,0,-27]],1.3,!0),c&&I(T,c.root,[.8,1.2,.8]);let f=F(e.get(`fisher`),`fisher`,`fish`,1.66);f&&(f.root.position.set(-7.3,0,-7),f.root.rotation.y=-Math.PI/2,I(O,f.root,[.9,1.8,.9]));let p=e.get(`dog`);if(p){let e=x(p.scene.clone(),.95);D(e,.15),e.traverse(e=>{e.castShadow=!t}),u=new r,u.add(e),u.position.set(-1.4,0,-2.2),a.add(u)}let m=e.get(`monkey`);if(m){let e=v(m.scene.clone(),.5);D(e,.25),e.traverse(e=>{e.castShadow=!t}),d=new r,d.add(e),a.add(d),I(S,d,[.6,.6,.6])}let h={};for(let[t,n]of e)h[t]=n;R=new K(a,h,{shadows:!t,start:[.8,4.5]});let g=e.get(`sailboat`);if(g)for(let[e,t,n]of[[-34,-26,6.5],[-52,-70,7],[-28,-115,6]]){let r=v(g.scene.clone(),n);D(r,.35),r.position.set(e,Y,t),r.rotation.y=Math.PI/2,a.add(r),l.push({obj:r,z0:t,range:6,speed:.04,phase:e})}}let R=null,z=null,B=null,V=null,H={center:[.6,1.5],radius:8,eyeHeight:1.6},U=new m;return{id:`seurat`,scene:a,startPose:{position:[.8,1.6,4.5],target:[-1.5,1.5,-12],fov:55},bounds:H,hotspots:P,toneMapping:7,async load(e){let t=await f(),n=q.flatMap(e=>{let n=t.seurat?.[e];return n?[[e,n.url]]:[]}),r=await b(n.map(([,e])=>e),e);L(new Map(n.map(([e],t)=>[e,r[t]])))},update(e,t){for(let t of Object.values(s))t.update(e);R?.update(e,V?.position??null);for(let e of[C,T,O,S]){let t=e.userData.follow;t&&e.position.copy(t.getWorldPosition(U))}let n=s.parasol_lady;if(d&&n){let e=n.root.rotation.y,r=Math.sin(e),i=Math.cos(e);d.position.set(n.root.position.x+r*1+i*.35,Math.abs(Math.sin(t*5.5))*.08,n.root.position.z+i*1-r*.35),d.rotation.y=e}u&&(u.rotation.y=.6+Math.sin(t*.25)*.5,u.rotation.x=.12+Math.sin(t*2.3)*.05,u.position.x=-1.4+Math.sin(t*.25)*.4);for(let e of l)e.obj.position.z=e.z0+Math.sin(t*e.speed+e.phase)*e.range,e.obj.rotation.z=Math.sin(t*.8+e.phase)*.03;if(a.getObjectByName(`water`).material.uniforms.uTime.value=t,z&&(B&&(z.uniforms.pixelRatio.value=B.getPixelRatio()),V)){let e=Math.hypot(V.position.x-H.center[0],V.position.z-H.center[1])/H.radius;z.uniforms.edge.value=E.smoothstep(e,.72,1)}},passes(e,t){return B=e,V=t,z??=A(3),[z]},dispose(){a.traverse(e=>{let t=e;t.geometry?.dispose();let n=Array.isArray(t.material)?t.material:t.material?[t.material]:[];for(let e of n)e.dispose()}),o.shadow.map?.dispose(),z?.dispose()},debug:{clip:e=>s[e]?.current??null,people:()=>Object.keys(s).length+(R?.figures.length??0),show:(e,t)=>{let n=a.getObjectByName(e);return n&&(n.visible=t),!!n},position:e=>{let t=s[e]?.root.position;return t?[t.x,t.y,t.z]:null}}}}export{ne as createSeuratWorld};