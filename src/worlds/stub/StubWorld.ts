import * as THREE from 'three';
import type { World, WorldId } from '../../core/types';
import { loadGLB } from '../../core/assets';

/** Test-only world: a coloured room with one note hotspot. `fail` makes load() fetch a missing GLB. */
export function createStubWorld(id: WorldId, fail = false): World {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(id === 'vangogh' ? '#1d2d5a' : id === 'hokusai' ? '#d8ccb0' : '#6f8f4a');
  scene.add(new THREE.HemisphereLight('#ffffff', '#333333', 2));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: '#555' }));
  ground.rotation.x = -Math.PI / 2;
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), new THREE.MeshStandardMaterial({ color: '#c94' }));
  pillar.position.set(0, 1, -4);
  pillar.name = 'stub-pillar';
  scene.add(ground, pillar);
  return {
    id,
    scene,
    startPose: { position: [0, 1.6, 4], target: [0, 1.4, -4], fov: 55 },
    bounds: { center: [0, 0], radius: 5, eyeHeight: 1.6 },
    hotspots: [{ id: 'stub-note', kind: 'note', title: 'Stub note', body: 'A test hotspot.', object: pillar }],
    async load(onProgress) {
      if (fail) await loadGLB('models/stub/missing.glb');
      onProgress(1);
    },
    update() {},
    passes() { return []; },
    dispose() {},
  };
}
