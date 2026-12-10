import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { Character } from '../../src/core/Character';

/** A one-bone rig with three clips, built in code so behaviour tests don't depend on a V2Fun download. */
function rig(): { scene: THREE.Group; animations: THREE.AnimationClip[] } {
  const scene = new THREE.Group();
  const hips = new THREE.Bone();
  hips.name = 'Hips';
  scene.add(hips);
  const track = (name: string, dur: number) =>
    new THREE.AnimationClip(name, dur, [new THREE.VectorKeyframeTrack('Hips.position', [0, dur], [0, 1, 0, 0, 1.1, 0])]);
  return { scene, animations: [track('walk', 1.2), track('Wave', 2), track('idle', 3)] };
}

/** Advance the character by `seconds` in 1/30 s steps, letting promise callbacks run between steps. */
async function run(c: Character, seconds: number): Promise<void> {
  for (let i = 0, n = Math.round(seconds * 30); i < n; i++) {
    c.update(1 / 30);
    await Promise.resolve();
  }
}

describe('Character', () => {
  it('lists clip names in lowercase', () => {
    expect(Character.fromGLTF(rig()).clips).toEqual(['walk', 'wave', 'idle']);
  });

  it('play() loops the named clip', () => {
    const c = Character.fromGLTF(rig());
    c.play('walk');
    expect(c.current).toBe('walk');
    expect(c.action('walk')!.loop).toBe(THREE.LoopRepeat);
    expect(c.action('walk')!.isRunning()).toBe(true);
  });

  it('play() with pingPong runs the clip forward then backward instead of jumping back to the start', async () => {
    const c = Character.fromGLTF(rig());
    c.play('walk', { pingPong: true, fade: 0 });
    expect(c.action('walk')!.loop).toBe(THREE.LoopPingPong);
    await run(c, 1.6); // 1.2 s forward, then 0.4 s back: the pose is the one at 0.8 s
    // the test clip moves the hips from y = 1 to 1.1 over its 1.2 s
    expect(c.root.getObjectByName('Hips')!.position.y).toBeCloseTo(1 + 0.1 * (0.8 / 1.2), 2);
  });

  it('react() returns to a ping-pong clip still ping-ponging', async () => {
    const c = Character.fromGLTF(rig());
    c.play('walk', { pingPong: true });
    await c.react('bow', 'walk');
    const p = c.react('wave', 'walk');
    await run(c, 2.2);
    await p;
    expect(c.action('walk')!.loop).toBe(THREE.LoopPingPong);
  });

  it('react() plays once, resolves after the clip, then returns to the given clip', async () => {
    const c = Character.fromGLTF(rig());
    c.play('walk');
    let done = false;
    const p = c.react('wave', 'walk').then(() => { done = true; });
    await run(c, 1.8);
    expect(done).toBe(false);
    expect(c.current).toBe('wave');
    await run(c, 0.5);
    await p;
    expect(done).toBe(true);
    expect(c.current).toBe('walk');
    expect(c.action('walk')!.isRunning()).toBe(true);
  });

  it('react() with an unknown clip resolves at once and keeps the current clip', async () => {
    const c = Character.fromGLTF(rig());
    c.play('idle');
    await c.react('bow', 'walk');
    expect(c.current).toBe('idle');
  });

  it('followPath() walks along the points at the given speed, facing the way it goes', async () => {
    const c = Character.fromGLTF(rig());
    c.followPath([[0, 0, 0], [10, 0, 0]], 2, false);
    await run(c, 1);
    expect(c.root.position.x).toBeCloseTo(2, 1);
    expect(c.root.position.z).toBeCloseTo(0, 5);
    expect(c.root.rotation.y).toBeCloseTo(Math.PI / 2, 2); // models face +Z; +X is a quarter turn
  });

  it('followPath() loops back to the start when loop is set, and pauses while reacting', async () => {
    const c = Character.fromGLTF(rig());
    c.followPath([[0, 0, 0], [1, 0, 0]], 1, true);
    await run(c, 1.5);
    expect(c.root.position.x).toBeLessThan(1); // turned at the end, coming back
    const x = c.root.position.x;
    void c.react('wave', 'walk');
    await run(c, 0.5);
    expect(c.root.position.x).toBeCloseTo(x, 5);
  });

  it('instances from one GLTF are independent', () => {
    const g = rig();
    const a = Character.fromGLTF(g);
    const b = Character.fromGLTF(g);
    a.root.position.x = 5;
    expect(b.root.position.x).toBe(0);
    expect(a.root).not.toBe(b.root);
  });
});

describe('Character with the real V2Fun walker', () => {
  it('loads the optimised GLB with its skinned mesh and walk/wave clips', async () => {
    const { readFileSync } = await import('node:fs');
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js');
    (globalThis as { self?: unknown }).self ??= globalThis; // three's texture path expects a browser global
    const buf = readFileSync('public/models/vangogh/walker1.glb');
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const quiet = console.error;
    console.error = () => {}; // Node has no image decoder; textures are irrelevant here
    try {
      const gltf = await loader.parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
      const c = Character.fromGLTF(gltf);
      expect(c.clips).toEqual(expect.arrayContaining(['walk', 'wave']));
      let skinned = 0;
      c.root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned++; });
      expect(skinned).toBeGreaterThan(0);
      c.play('walk');
      c.update(0.5);
      expect(c.action('walk')!.time).toBeCloseTo(0.5, 2);
    } finally {
      console.error = quiet;
    }
  });
});
