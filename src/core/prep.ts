import * as THREE from 'three';

/**
 * Whether the view has held still long enough that a short pause in drawing would go unseen: the museum front
 * waiting for its click, the title card, a visitor standing in the gallery. Moving or turning starts it again.
 */
export class Stillness {
  private readonly last = new THREE.Matrix4();
  private still = 0;

  constructor(private readonly after = 0.5) {}

  update(camera: THREE.Camera, dt: number): boolean {
    camera.updateMatrixWorld();
    if (!camera.matrixWorld.equals(this.last)) {
      this.last.copy(camera.matrixWorld);
      this.still = 0;
      return false;
    }
    this.still += dt;
    return this.still >= this.after;
  }

  /** Forget the stillness (a visitor acted): the next pause must be earned again. */
  reset(): void {
    this.still = 0;
  }
}

/** Everything a scene draws as it stands: meshes, sprites, points and lines whose parents are all visible. */
export function drawables(scene: THREE.Object3D): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  const walk = (o: THREE.Object3D): void => {
    if (!o.visible) return;
    const d = o as THREE.Mesh & THREE.Sprite & THREE.Points & THREE.Line;
    if (d.isMesh || d.isSprite || d.isPoints || d.isLine) out.push(o);
    for (const c of o.children) walk(c);
  };
  for (const c of scene.children) walk(c);
  return out;
}
