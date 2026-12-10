import * as THREE from 'three';

/**
 * Full-screen overlay drawn on top of the 3D view during the match cut: the flat painting inside its
 * on-screen rectangle (dark gallery wall outside it), dissolving in brush-like noise from the centre out.
 * progress 0 = painting fully visible, 1 = fully dissolved (the world shows through).
 */
export class PaintingOverlay {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mat: THREE.ShaderMaterial;
  private textures = new Map<string, THREE.Texture>();
  visible = false;

  constructor() {
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uMap: { value: null },
        uRect: { value: new THREE.Vector4(-1, -1, 1, 1) }, // NDC minX, minY, maxX, maxY
        uProgress: { value: 0 },
        uAspect: { value: 1 },
        uWall: { value: new THREE.Color('#0c0a09') },
      },
      vertexShader: /* glsl */ `
        varying vec2 vNdc;
        void main() { vNdc = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform vec4 uRect; uniform float uProgress; uniform float uAspect; uniform vec3 uWall;
        varying vec2 vNdc;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
        void main() {
          vec2 uv = (vNdc - uRect.xy) / (uRect.zw - uRect.xy);
          bool inside = all(greaterThanEqual(uv, vec2(0.0))) && all(lessThanEqual(uv, vec2(1.0)));
          vec3 col = inside ? texture2D(uMap, uv).rgb : uWall;
          // brush-stroke shaped noise: stretched along a diagonal, plus distance from centre so it opens outward
          vec2 p = vNdc * vec2(uAspect, 1.0);
          vec2 q = mat2(0.8, -0.6, 0.6, 0.8) * p;
          float n = fbm(q * vec2(2.2, 7.5));
          float d = length(p) / (length(vec2(uAspect, 1.0)));
          float field = 0.55 * n + 0.45 * d;
          float edge = uProgress * 1.25 - 0.1;
          float a = smoothstep(edge - 0.06, edge + 0.06, field);
          if (a <= 0.001) discard;
          gl_FragColor = vec4(col, a);
          #include <colorspace_fragment>
        }`,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    quad.frustumCulled = false;
    this.scene.add(quad);
  }

  show(paintingUrl: string, rectNdc: THREE.Vector4, aspect: number): void {
    let tex = this.textures.get(paintingUrl);
    if (!tex) {
      tex = new THREE.TextureLoader().load(paintingUrl);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.textures.set(paintingUrl, tex);
    }
    this.mat.uniforms.uMap.value = tex;
    this.mat.uniforms.uRect.value.copy(rectNdc);
    this.mat.uniforms.uAspect.value = aspect;
    this.visible = true;
  }

  setProgress(p: number): void { this.mat.uniforms.uProgress.value = p; }

  hide(): void { this.visible = false; }

  render(renderer: THREE.WebGLRenderer): void {
    if (!this.visible) return;
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.autoClear = auto;
  }
}
