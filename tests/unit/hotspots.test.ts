import { describe, it, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { Hotspots } from '../../src/core/Hotspots';

beforeAll(() => {
  // the marker texture draws on a canvas; node has none, so give it a do-nothing one
  const ctx = new Proxy({}, { get: (_t, k) => (k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}) });
  (globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
});

const box = () => new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1));

describe('Hotspots', () => {
  it('puts the marker above the object it belongs to', () => {
    const scene = new THREE.Scene();
    const obj = box();
    obj.position.set(3, 1, -2);
    scene.add(obj);
    const h = new Hotspots();
    h.add({ id: 'a', kind: 'note', title: 'A', object: obj }, scene, 0.5);
    const m = h.markerOf('a')!;
    expect(m.position.x).toBeCloseTo(3, 5);
    expect(m.position.z).toBeCloseTo(-2, 5);
    expect(m.position.y).toBeCloseTo(2 + 0.45, 5);
  });

  it('keeps the marker over an object that moves', () => {
    const scene = new THREE.Scene();
    const obj = box();
    scene.add(obj);
    const h = new Hotspots();
    h.add({ id: 'walker', kind: 'react', title: 'W', object: obj }, scene);
    const before = h.markerOf('walker')!.position.clone();
    obj.position.set(5, 0, -7);
    obj.updateMatrixWorld();
    h.update(0);
    const after = h.markerOf('walker')!.position;
    expect(after.x - before.x).toBeCloseTo(5, 5);
    expect(after.z - before.z).toBeCloseTo(-7, 5);
    expect(after.y).toBeCloseTo(before.y, 5);
  });
});
