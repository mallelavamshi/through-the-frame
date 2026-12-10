// Dev-only: ?m=vangogh/walker1&clip=walk&t=0.8&yaw=0  — shows one V2Fun model (not part of the build).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Character } from '../src/core/Character';

const q = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#9aa4b0');
scene.add(new THREE.HemisphereLight('#ffffff', '#555555', 2.2));
const sun = new THREE.DirectionalLight('#ffffff', 2);
sun.position.set(2, 4, 3);
scene.add(sun, new THREE.GridHelper(4, 8, '#333', '#666'));
const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.01, 100);
const controls = new OrbitControls(camera, renderer.domElement);

const c = await Character.load(`models/${q.get('m') ?? 'vangogh/walker1'}.glb`);
scene.add(c.root);
if (q.get('clip')) c.play(q.get('clip')!, { fade: 0 });
c.update(Number(q.get('t') ?? 0));
renderer.render(scene, camera); // poses the skeleton so the skinned bounds are right
const box = new THREE.Box3().setFromObject(c.root, true);
const size = box.getSize(new THREE.Vector3());
c.root.position.y -= box.min.y;
c.root.rotation.y = Number(q.get('yaw') ?? 0);
const h = Math.max(size.x, size.y, size.z);
controls.target.set(0, size.y / 2, 0);
camera.position.set(h * 0.9, size.y * 0.7, h * 2.4);
controls.update();
document.getElementById('hud')!.textContent = `${q.get('m')}  size ${size.toArray().map((v) => v.toFixed(2)).join(' × ')}\nclips: ${c.clips.join(', ')}`;
const clock = new THREE.Clock();
const still = q.has('t');
renderer.setAnimationLoop(() => {
  if (!still) c.update(clock.getDelta());
  controls.update();
  renderer.render(scene, camera);
});
(window as unknown as { ready: boolean }).ready = true;
