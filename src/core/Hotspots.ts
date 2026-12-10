import * as THREE from 'three';
import type { HotspotDef } from './types';

let markerTex: THREE.CanvasTexture | null = null;
function markerTexture(): THREE.CanvasTexture {
  if (markerTex) return markerTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 8, 64, 64, 60);
  grd.addColorStop(0, 'rgba(255,236,190,0.95)');
  grd.addColorStop(0.35, 'rgba(255,214,140,0.55)');
  grd.addColorStop(1, 'rgba(255,214,140,0)');
  g.fillStyle = grd;
  g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255,248,230,0.95)'; g.lineWidth = 5;
  g.beginPath(); g.arc(64, 64, 26, 0, Math.PI * 2); g.stroke();
  markerTex = new THREE.CanvasTexture(c);
  markerTex.colorSpace = THREE.SRGBColorSpace;
  return markerTex;
}

interface Entry { def: HotspotDef; marker: THREE.Sprite }

/** Clickable spots inside a world: a glowing marker above each object plus click-to-activate. */
export class Hotspots {
  private entries: Entry[] = [];
  private raycaster = new THREE.Raycaster();
  private card: HTMLDivElement | null = null;

  add(def: HotspotDef, scene: THREE.Scene, markerScale = 0.35): void {
    const box = new THREE.Box3().setFromObject(def.object);
    const top = new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2);
    const marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: markerTexture(), transparent: true, depthWrite: false, depthTest: false }));
    marker.renderOrder = 999;
    marker.position.copy(top).add(new THREE.Vector3(0, markerScale * 0.9, 0));
    marker.scale.setScalar(markerScale);
    marker.userData.hotspotId = def.id;
    marker.userData.baseScale = markerScale;
    scene.add(marker);
    this.entries.push({ def, marker });
  }

  clear(): void {
    for (const e of this.entries) e.marker.removeFromParent();
    this.entries = [];
    this.hideNote();
  }

  get defs(): HotspotDef[] { return this.entries.map((e) => e.def); }

  markerOf(id: string): THREE.Sprite | null { return this.entries.find((e) => e.def.id === id)?.marker ?? null; }

  /** Pulse the markers gently so visitors notice them. */
  update(t: number): void {
    for (const e of this.entries) e.marker.scale.setScalar(e.marker.userData.baseScale * (1 + 0.12 * Math.sin(t * 2.4)));
  }

  pick(ndc: THREE.Vector2, camera: THREE.Camera): HotspotDef | null {
    this.raycaster.setFromCamera(ndc, camera);
    const targets: THREE.Object3D[] = [];
    for (const e of this.entries) targets.push(e.marker, e.def.object);
    const hit = this.raycaster.intersectObjects(targets, true)[0];
    if (!hit) return null;
    for (const e of this.entries) {
      let o: THREE.Object3D | null = hit.object;
      while (o) { if (o === e.marker || o === e.def.object) return e.def; o = o.parent; }
    }
    return null;
  }

  async activate(def: HotspotDef): Promise<void> {
    if (def.kind === 'note') this.showNote(def);
    await def.onActivate?.();
  }

  showNote(def: HotspotDef): void {
    this.hideNote();
    const el = document.createElement('div');
    el.className = 'note-card';
    el.innerHTML = `<button class="note-close" aria-label="Close">×</button><h3></h3><p></p>`;
    el.querySelector('h3')!.textContent = def.title;
    el.querySelector('p')!.textContent = def.body ?? '';
    el.querySelector('button')!.addEventListener('click', () => this.hideNote());
    document.body.appendChild(el);
    this.card = el;
  }

  hideNote(): void {
    this.card?.remove();
    this.card = null;
  }
}
