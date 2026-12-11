import * as THREE from 'three';
import type { CameraPose } from './types';

/** Seconds per phase. In: dive → warp (held while the world loads) → fall → land → pull. Out: rise → unzoom. */
export const JUMP = { dive: 0.8, warp: 1.0, fall: 1.3, land: 0.35, pull: 1.0, rise: 0.8, unzoom: 0.9 };

export type WarpPhase = 'dive' | 'warp' | 'fall' | 'rise' | 'unzoom';

/** What the overlay shows: zoom 0 = the painting in its frame, 1 = filling the screen; tunnel, flash and alpha 0..1. */
export interface WarpLook { zoom: number; tunnel: number; flash: number; alpha: number }

const smooth = (e0: number, e1: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

export function warpLook(phase: WarpPhase, k: number): WarpLook {
  switch (phase) {
    case 'dive': return { zoom: smooth(0, 1, k), tunnel: 0, flash: 0, alpha: 1 };
    case 'warp': return { zoom: 1, tunnel: smooth(0, 0.35, k), flash: smooth(0.75, 1, k), alpha: 1 };
    case 'fall': return { zoom: 1, tunnel: 1, flash: 1, alpha: 1 - smooth(0, 0.3, k) };
    case 'rise': return { zoom: 1, tunnel: smooth(0, 0.3, k), flash: smooth(0.7, 1, k), alpha: smooth(0, 0.3, k) };
    case 'unzoom': return { zoom: 1 - smooth(0.2, 1, k), tunnel: 1 - smooth(0, 0.3, k), flash: 1 - smooth(0, 0.25, k), alpha: 1 };
  }
}

/**
 * The first-person drop: from `height` metres above the landing spot, looking steeply down, accelerating like a fall,
 * levelling out to look along `facing` (model yaw, 0 = +z) at eye height on landing. FOV narrows from the warp's 95.
 */
export function fallPose(at: { x: number; z: number }, ground: number, facing: number, k: number, endFov = 60, height = 16, eye = 1.6): CameraPose {
  const y = ground + eye + height * (1 - k * k);
  const pitch = -1.0 * Math.pow(1 - k, 1.5);
  const d = 4;
  const target: [number, number, number] = [
    at.x + Math.sin(facing) * Math.cos(pitch) * d,
    y + Math.sin(pitch) * d,
    at.z + Math.cos(facing) * Math.cos(pitch) * d,
  ];
  return { position: [at.x, y, at.z], target, fov: endFov + (95 - endFov) * (1 - k) * (1 - k) };
}

/**
 * Full-screen overlay for the jump: the painting rushes at you from its frame, becomes a tunnel built from its own
 * colours, flashes white, and the white thins away to reveal the world. Drawn in NDC, so a resize never uncovers it.
 */
export class Warp {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  visible = false;
  private mat: THREE.ShaderMaterial;
  private time = 0;
  private dir = 1;
  private textures = new Map<string, THREE.Texture>();
  private size = new THREE.Vector2();

  constructor() {
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uMap: { value: null },
        uRect: { value: new THREE.Vector4(-1, -1, 1, 1) },
        uAspect: { value: 1 },
        uZoom: { value: 0 },
        uTunnel: { value: 0 },
        uFlash: { value: 0 },
        uAlpha: { value: 1 },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vNdc;
        void main() { vNdc = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform vec4 uRect; uniform float uAspect, uZoom, uTunnel, uFlash, uAlpha, uTime;
        varying vec2 vNdc;
        vec2 mirror(vec2 u) { return abs(fract(u * 0.5) * 2.0 - 1.0); }

        // the flat painting, scaled from its frame (zoom 0) to past the screen edges (zoom 1), smeared toward the centre
        vec4 flatPainting(vec2 ndc) {
          vec2 c = 0.5 * (uRect.xy + uRect.zw);
          vec2 h = 0.5 * (uRect.zw - uRect.xy);
          float cover = max(1.0 / h.x, 1.0 / h.y) * 1.15;
          float s = pow(cover, uZoom);
          vec2 uv = (ndc - mix(c, vec2(0.0), uZoom)) / (h * s) * 0.5 + 0.5;
          vec3 col = vec3(0.0);
          for (int i = 0; i < 6; i++) col += texture2D(uMap, mix(uv, vec2(0.5), float(i) * 0.016 * uZoom)).rgb;
          float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
          return vec4(col / 6.0, inside);
        }

        // a tunnel lined with the painting, streaking past; light at the far end
        vec3 tunnel(vec2 ndc) {
          vec2 p = ndc * vec2(uAspect, 1.0);
          float r = max(length(p), 1e-3);
          float a = atan(p.y, p.x) / 3.14159265;
          float depth = 0.45 / r + uTime;
          vec3 col = vec3(0.0);
          for (int i = 0; i < 5; i++) {
            float d = float(i) * 0.02 * (1.0 + 3.0 * uTunnel);
            col += texture2D(uMap, mirror(vec2(a + 0.04 * sin(depth * 0.9), (depth + d) * 0.3))).rgb;
          }
          col /= 5.0;
          col *= 0.75 + 0.5 * smoothstep(0.15, 0.0, abs(fract(depth * 1.5) - 0.5) - 0.3);
          col = mix(col, vec3(1.0, 0.96, 0.88), smoothstep(0.32, 0.0, r));
          return col * (1.0 - 0.4 * smoothstep(0.9, 1.9, r));
        }

        void main() {
          vec4 f = uTunnel < 0.999 ? flatPainting(vNdc) : vec4(0.0);
          vec3 col = mix(f.rgb, tunnel(vNdc), uTunnel);
          float a = max(f.a, uTunnel);
          col = mix(col, vec3(1.0, 0.98, 0.94), uFlash);
          a = max(a, uFlash) * uAlpha;
          if (a <= 0.001) discard;
          gl_FragColor = vec4(col, a);
          #include <colorspace_fragment>
        }`,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    quad.frustumCulled = false;
    this.scene.add(quad);
  }

  /** Start showing `painting` (a loaded texture, or a URL) whose frame covers `rectNdc`. dir -1 runs the tunnel backwards. */
  show(painting: THREE.Texture | string, rectNdc: THREE.Vector4, dir: 1 | -1 = 1): void {
    let tex = typeof painting === 'string' ? this.textures.get(painting) : painting;
    if (!tex && typeof painting === 'string') {
      tex = new THREE.TextureLoader().load(painting);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.textures.set(painting, tex);
    }
    this.mat.uniforms.uMap.value = tex;
    this.mat.uniforms.uRect.value.copy(rectNdc);
    this.dir = dir;
    this.time = dir > 0 ? 0 : 40;
    this.look(dir > 0 ? warpLook('dive', 0) : warpLook('rise', 0));
    this.visible = true;
  }

  setRect(rectNdc: THREE.Vector4): void { this.mat.uniforms.uRect.value.copy(rectNdc); }

  look(l: WarpLook): void {
    const u = this.mat.uniforms;
    u.uZoom.value = l.zoom;
    u.uTunnel.value = l.tunnel;
    u.uFlash.value = l.flash;
    u.uAlpha.value = l.alpha;
  }

  hide(): void { this.visible = false; }

  /**
   * Draw the overlay once, hidden or not, to the screen (with the renderer's current tone mapping), so the GPU has
   * built its shader before a jump first shows it; that build took 0.6–0.8 s on the first frame of the fall. The caller
   * draws its own frame over this one.
   */
  prepare(renderer: THREE.WebGLRenderer): void {
    const shown = this.visible;
    const target = renderer.getRenderTarget();
    renderer.setRenderTarget(null);
    this.visible = true;
    this.render(renderer);
    this.visible = shown;
    renderer.setRenderTarget(target);
  }

  update(dt: number): void {
    if (!this.visible) return;
    // the tunnel speeds up as it opens
    this.time += dt * (0.35 + 2.4 * this.mat.uniforms.uTunnel.value) * this.dir;
    this.mat.uniforms.uTime.value = this.time;
  }

  render(renderer: THREE.WebGLRenderer): void {
    if (!this.visible) return;
    renderer.getSize(this.size);
    this.mat.uniforms.uAspect.value = this.size.x / Math.max(1, this.size.y);
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.autoClear = auto;
  }
}

/**
 * A puff of dust (or spray) kicked up around the landing spot. Each mote is a small camera-facing sprite: as GL
 * points, the motes right under the camera were drawn hundreds of pixels wide, and ANGLE's point emulation on
 * Direct3D stalled the landing for over a second, every time.
 */
export class Dust {
  readonly root = new THREE.Group();
  private readonly motes: THREE.Sprite[] = [];
  private readonly mat: THREE.SpriteMaterial;
  private vel: Float32Array;
  private age = 0;
  private readonly life = 1.6;
  private readonly count = 40;

  constructor(color = '#efe6d2') {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    this.mat = new THREE.SpriteMaterial({ color, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0 });
    for (let i = 0; i < this.count; i++) {
      const m = new THREE.Sprite(this.mat);
      m.frustumCulled = false;
      this.motes.push(m);
      this.root.add(m);
    }
    this.vel = new Float32Array(this.count * 3);
    this.root.visible = false;
  }

  burst(parent: THREE.Object3D, at: { x: number; z: number }, ground: number): void {
    for (let i = 0; i < this.count; i++) {
      const a = (i / this.count) * Math.PI * 2 + Math.random() * 0.3;
      const r = 0.25 + Math.random() * 0.2;
      this.motes[i].position.set(at.x + Math.cos(a) * r, ground + 0.05 + Math.random() * 0.1, at.z + Math.sin(a) * r);
      const s = 1.6 + Math.random() * 1.6;
      this.vel.set([Math.cos(a) * s, 0.4 + Math.random() * 0.9, Math.sin(a) * s], i * 3);
    }
    this.age = 0;
    this.mat.opacity = 0;
    parent.add(this.root);
    this.root.visible = true;
  }

  update(dt: number): void {
    if (!this.root.visible) return;
    this.age += dt;
    const drag = Math.exp(-dt * 3.2);
    const k = this.age / this.life;
    const size = 0.55 + k * 0.9;
    for (let i = 0; i < this.count; i++) {
      this.vel[i * 3] *= drag; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * drag - dt * 0.6; this.vel[i * 3 + 2] *= drag;
      const m = this.motes[i];
      m.position.x += this.vel[i * 3] * dt; m.position.y += this.vel[i * 3 + 1] * dt; m.position.z += this.vel[i * 3 + 2] * dt;
      m.scale.setScalar(size);
    }
    this.mat.opacity = 0.85 * Math.min(1, k * 8) * (1 - k);
    if (k >= 1) { this.root.visible = false; this.root.removeFromParent(); }
  }
}
