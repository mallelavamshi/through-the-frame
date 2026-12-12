import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadGLB, loadManifest } from '../core/assets';
import { Character } from '../core/Character';
import { measure } from '../core/fit';

/**
 * Stills for the Behind the Frame panel: `?capture=<world>/<asset>&step=model|rig|motion&clip=<name>`
 * renders one V2Fun model on paper-coloured ground and sets body[data-captured] when the frame is
 * ready for tools/capture-behind.mjs to screenshot. `&glb=<url>` shows any GLB instead (e.g. a trial walk from raw/).
 */
export async function runCapture(params: URLSearchParams): Promise<void> {
  const [world, asset] = (params.get('capture') ?? '').split('/');
  const step = params.get('step') ?? 'model';
  const clip = params.get('clip') ?? '';
  const size = 720;

  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(size, size);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.domElement.id = 'capture';
  document.body.style.background = '#ece4d4';
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#ece4d4');
  scene.add(new THREE.HemisphereLight('#fffaf0', '#b8a888', 1.6));
  const key = new THREE.DirectionalLight('#ffffff', 2.2);
  key.position.set(3, 5, 4);
  scene.add(key);

  const manifest = await loadManifest();
  const entry = manifest[world]?.[asset];
  const url = params.get('glb') ?? entry?.url;
  if (!url) throw new Error(`no asset ${world}/${asset}`);
  const gltf = await loadGLB(url);

  const group = new THREE.Group();
  scene.add(group);
  if (step === 'model') {
    group.add(gltf.scene);
    // long things (boats) lying along the view axis are turned side-on
    const e = measure(gltf.scene).getSize(new THREE.Vector3());
    gltf.scene.rotation.y = e.z > e.x * 1.5 ? Math.PI / 2 + 0.3 : 0.55;
  } else if (step === 'rig') {
    // the auto-rigged skeleton drawn through a pale, see-through body
    const c = Character.fromGLTF(gltf);
    c.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.material = new THREE.MeshStandardMaterial({ color: '#d9cfbf', transparent: true, opacity: 0.32, depthWrite: false });
    });
    c.root.rotation.y = 0.35;
    group.add(c.root);
    group.updateMatrixWorld(true);
    const helper = new THREE.SkeletonHelper(c.root);
    const mat = helper.material as THREE.LineBasicMaterial;
    mat.depthTest = false;
    mat.linewidth = 2;
    mat.vertexColors = false;
    mat.color.set('#a3311f');
    helper.renderOrder = 10;
    scene.add(helper);
    const joint = new THREE.SphereGeometry(1, 10, 8);
    const jointMat = new THREE.MeshBasicMaterial({ color: '#7a2416', depthTest: false });
    const box = measure(c.root);
    const r = (box.max.y - box.min.y) * 0.008;
    c.root.traverse((o) => {
      if ((o as THREE.Bone).isBone) {
        const s = new THREE.Mesh(joint, jointMat);
        s.scale.setScalar(r);
        s.renderOrder = 11;
        o.getWorldPosition(s.position);
        scene.add(s);
      }
    });
  } else {
    // three moments of the motion, side by side, the earlier ones fainter
    // ?times=0,0.25,… lays out any moments, all solid (for choosing held poses)
    const picked = params.get('times')?.split(',').map(Number).filter((n) => Number.isFinite(n));
    // &yaw= turns the figures (radians; 0 = facing the camera, π = from behind); nearly in profile by default
    const yaw = Number(params.get('yaw') ?? 1.15);
    const times = picked?.length ? picked : [0.1, 0.35, 0.6];
    const one = Character.fromGLTF(gltf);
    const probe = one.action(clip);
    const dur = probe?.getClip().duration ?? 1;
    let x = 0;
    times.forEach((f, i) => {
      const c = i === 0 ? one : Character.fromGLTF({ scene: cloneSkinned(gltf.scene), animations: gltf.animations });
      c.play(clip, { fade: 0 });
      const a = c.action(clip);
      if (a) { a.time = f * dur; }
      c.update(0.0001);
      const fade = picked?.length ? 1 : 0.45 + 0.55 * (i / (times.length - 1));
      c.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const mat = (m.material as THREE.MeshStandardMaterial).clone();
        mat.transparent = fade < 1;
        mat.opacity = fade;
        m.material = mat;
      });
      c.root.rotation.y = yaw;
      c.root.updateMatrixWorld(true);
      const b = measure(c.root);
      c.root.position.x = x - b.min.x;
      x += (b.max.x - b.min.x) * 1.05;
      // nearly in profile, so strides and pulls read
      c.root.rotation.y = yaw;
      group.add(c.root);
    });
  }

  // frame it: centre the group and fit its bounding box to the square view
  group.updateMatrixWorld(true);
  const b = measure(group);
  const centre = b.getCenter(new THREE.Vector3());
  const extent = b.getSize(new THREE.Vector3());
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 1000);
  // fit what the camera sees (width and height); depth matters little from the front
  const radius = Math.max(extent.x, extent.y, extent.z * 0.4) * 0.6;
  const dist = radius / Math.tan(THREE.MathUtils.degToRad(15));
  camera.position.set(centre.x + dist * 0.25, centre.y + dist * 0.12, centre.z + dist);
  camera.lookAt(centre);
  renderer.render(scene, camera);
  document.body.dataset.captured = '1';
}
