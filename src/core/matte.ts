import type * as THREE from 'three';

/**
 * V2Fun textures already carry the painted colour: make them matte and partly self-lit, so the
 * colours read like paint from every side and light only shapes them.
 */
export function matte(obj: THREE.Object3D, glow = 0.45): void {
  obj.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (!m || !('roughness' in m)) return;
    m.roughness = 1;
    m.metalness = 0;
    m.envMapIntensity = 0;
    if (m.map) { m.emissiveMap = m.map; m.emissive.setScalar(glow); }
    m.needsUpdate = true;
  });
}
