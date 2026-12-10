import * as THREE from 'three';
import { Character } from './Character';
import { fitToHeight } from './fit';
import { loadGLB, loadManifest } from './assets';

export const AVATAR_HEIGHT = 1.75;

/** A plain figure that stands in while the V2Fun avatar loads, or if it cannot. */
function mannequin(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#2d3a55', roughness: 0.7 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.95, 4, 12), mat);
  body.position.y = 0.2 + 0.95 / 2 + 0.05;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), new THREE.MeshStandardMaterial({ color: '#d7b49a', roughness: 0.8 }));
  head.position.y = AVATAR_HEIGHT - 0.13;
  g.add(body, head);
  return g;
}

/**
 * The visitor inside the paintings: the user's own V2Fun avatar (manifest avatar.user) when it exists,
 * else the V2Fun stand-in (avatar.standin), else a mannequin. Walks, idles and lands.
 */
export class Avatar {
  readonly root = new THREE.Group();
  source: 'user' | 'standin' | 'mannequin' = 'mannequin';
  private ch: Character | null = null;
  private walking = false;
  private loading: Promise<void> | null = null;

  constructor() {
    this.root.name = 'avatar';
    this.root.add(mannequin());
  }

  load(): Promise<void> {
    this.loading ??= (async () => {
      try {
        const m = await loadManifest();
        const entry = m.avatar?.user ?? m.avatar?.standin;
        if (!entry) return;
        const ch = Character.fromGLTF(await loadGLB(entry.url));
        ch.root.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.frustumCulled = false; }
        });
        // measure in the standing pose: the clips place the hips differently from the bind pose
        ch.play('idle', { fade: 0 });
        ch.update(0.01);
        const fitted = fitToHeight(ch.root, AVATAR_HEIGHT);
        this.root.clear();
        this.root.add(fitted);
        this.ch = ch;
        this.source = m.avatar?.user ? 'user' : 'standin';
        if (this.walking) ch.play('walk', { fade: 0 });
      } catch {
        /* keep the mannequin */
      }
    })();
    return this.loading;
  }

  setWalking(on: boolean): void {
    if (on === this.walking) return;
    this.walking = on;
    this.ch?.play(on ? 'walk' : 'idle', { fade: 0.2 });
  }

  /** The landing: crouched on arrival, rising to look around. */
  land(): Promise<void> {
    if (!this.ch?.action('land')) return Promise.resolve();
    return this.ch.react('land', this.walking ? 'walk' : 'idle');
  }

  play(name: string): void { this.ch?.play(name, { fade: 0.25 }); }

  update(dt: number): void { this.ch?.update(dt); }
}
