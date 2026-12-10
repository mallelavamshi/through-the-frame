import * as THREE from 'three';

/** World-space bounds, posing skinned meshes first so characters measure as they look. */
export function measure(obj: THREE.Object3D): THREE.Box3 {
  obj.updateMatrixWorld(true);
  let skinned = false;
  obj.traverse((o) => {
    const s = o as THREE.SkinnedMesh;
    if (s.isSkinnedMesh) { skinned = true; s.skeleton.update(); }
  });
  return new THREE.Box3().setFromObject(obj, skinned);
}

/**
 * Wrap a model so it is `height` tall, stands on y = 0 and is centred on the origin in x/z.
 * Move and turn the returned wrapper; the model inside keeps its own transform.
 */
export function fitToHeight(model: THREE.Object3D, height: number): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = `${model.name || 'model'}-fit`;
  model.removeFromParent();
  model.updateMatrixWorld(true);
  const b = measure(model);
  const s = height / Math.max(1e-6, b.max.y - b.min.y);
  model.scale.multiplyScalar(s);
  model.position.set(
    model.position.x * s - ((b.min.x + b.max.x) / 2) * s,
    model.position.y * s - b.min.y * s,
    model.position.z * s - ((b.min.z + b.max.z) / 2) * s,
  );
  wrapper.add(model);
  return wrapper;
}

/** rotation.y that lays the model's longest horizontal side along yaw `dir` (0 = +Z). */
export function longAxisYaw(model: THREE.Object3D, dir: number): number {
  const b = measure(model);
  return dir + (b.max.x - b.min.x > b.max.z - b.min.z ? Math.PI / 2 : 0);
}

/** Like fitToHeight, but scales so the longest horizontal side is `length` (boats, carts). */
export function fitToLength(model: THREE.Object3D, length: number): THREE.Group {
  model.removeFromParent();
  model.updateMatrixWorld(true);
  const b = measure(model);
  const long = Math.max(b.max.x - b.min.x, b.max.z - b.min.z, 1e-6);
  return fitToHeight(model, (b.max.y - b.min.y) * (length / long));
}

/**
 * Height of the surface you would stand on at each (x, z) of `obj` (its parent's space): the first hit of a ray cast
 * straight down, median over the points so a bench or a rail under one point does not count. Null if nothing is hit.
 */
export function surfaceHeight(obj: THREE.Object3D, points: [number, number][]): number | null {
  obj.updateMatrixWorld(true);
  const top = new THREE.Box3().setFromObject(obj).max.y + 1;
  const ray = new THREE.Raycaster();
  const hits: number[] = [];
  for (const [x, z] of points) {
    ray.set(new THREE.Vector3(x, Number.isFinite(top) ? top : 100, z), new THREE.Vector3(0, -1, 0));
    const h = ray.intersectObject(obj, true)[0];
    if (h) hits.push(h.point.y);
  }
  if (!hits.length) return null;
  hits.sort((a, b) => a - b);
  return hits[Math.floor(hits.length / 2)];
}
