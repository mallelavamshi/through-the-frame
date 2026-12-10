import * as THREE from 'three';
import './ui/styles.css';
import { Gallery } from './gallery/Gallery';
import { Controls } from './core/Controls';
import { showIntro } from './ui/overlay';
import { WORLD_IDS } from './content/worlds';

const container = document.getElementById('app')!;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
container.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.05, 500);
const gallery = new Gallery(renderer);
const controls = new Controls(camera, renderer.domElement);
controls.setPose(gallery.startPose);
controls.setBounds(gallery.bounds);
controls.enabled = true;
showIntro();

(window as unknown as { __ttf: unknown }).__ttf = {
  debug: {
    paintings: () => WORLD_IDS.map((id) => ({ id, loaded: gallery.loaded[id] })),
    /** Render once and read the centre pixel before the drawing buffer is cleared. */
    centerPixel: () => {
      renderer.render(gallery.scene, camera);
      const gl = renderer.getContext();
      const px = new Uint8Array(4);
      gl.readPixels(gl.drawingBufferWidth >> 1, gl.drawingBufferHeight >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return Array.from(px);
    },
  },
};

function resize(): void {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);

const clock = new THREE.Clock();
let first = true;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  controls.update(dt);
  gallery.update(dt, clock.elapsedTime);
  renderer.render(gallery.scene, camera);
  if (first) { first = false; document.body.dataset.appReady = '1'; }
});
