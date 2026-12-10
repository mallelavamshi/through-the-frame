import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { fitToHeight, fitToLength, measure, longAxisYaw } from '../../src/core/fit';

const box = (w: number, h: number, d: number, at: THREE.Vector3Tuple = [0, 0, 0]) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d));
  m.position.set(...at);
  const g = new THREE.Group();
  g.add(m);
  return g;
};

describe('fit helpers', () => {
  it('fitToHeight scales to the height, stands the model on y=0 and centres it in x/z', () => {
    const wrapped = fitToHeight(box(2, 4, 1, [5, 3, -2]), 10);
    const b = measure(wrapped);
    expect(b.max.y - b.min.y).toBeCloseTo(10, 5);
    expect(b.min.y).toBeCloseTo(0, 5);
    expect((b.min.x + b.max.x) / 2).toBeCloseTo(0, 5);
    expect((b.min.z + b.max.z) / 2).toBeCloseTo(0, 5);
  });
  it('fitToHeight returns a wrapper, so callers can still move and turn the result freely', () => {
    const inner = box(1, 1, 1);
    const wrapped = fitToHeight(inner, 2);
    expect(wrapped).not.toBe(inner);
    wrapped.position.set(3, 0, 3);
    expect(measure(wrapped).min.x).toBeCloseTo(2, 5);
  });
  it('fitToHeight ignores where the model used to hang (re-entering a world reuses cached models)', () => {
    const model = box(1, 2, 1);
    const old = new THREE.Group();
    old.position.set(10, 4, 0);
    old.rotation.y = 1;
    old.add(model);
    old.updateMatrixWorld(true); // as after a rendered frame
    const b = measure(fitToHeight(model, 4));
    expect(b.max.y - b.min.y).toBeCloseTo(4, 5);
    expect(b.min.y).toBeCloseTo(0, 5);
    expect((b.min.x + b.max.x) / 2).toBeCloseTo(0, 5);
  });
  it('fitToLength scales by the longest horizontal side and still stands the model on y=0', () => {
    const b = measure(fitToLength(box(1, 2, 6), 12));
    expect(b.max.z - b.min.z).toBeCloseTo(12, 5);
    expect(b.max.y - b.min.y).toBeCloseTo(4, 5);
    expect(b.min.y).toBeCloseTo(0, 5);
  });
  it('longAxisYaw turns a model so its longest horizontal side runs along a direction', () => {
    expect(longAxisYaw(box(4, 1, 1), 0)).toBeCloseTo(Math.PI / 2, 5); // long X axis → face +Z: quarter turn
    expect(longAxisYaw(box(1, 1, 4), 0)).toBeCloseTo(0, 5);
  });
});

describe('surfaceHeight', () => {
  it('finds the floor you would stand on: the top surface under each point, median of the hits', async () => {
    const { surfaceHeight } = await import('../../src/core/fit');
    const g = new THREE.Group();
    const floor = new THREE.Mesh(new THREE.BoxGeometry(2, 0.2, 6)); // top at y = 0.9
    floor.position.y = 0.8;
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2, 0.1, 0.3)); // a thwart higher up at z = 1
    bench.position.set(0, 1.4, 1);
    g.add(floor, bench);
    expect(surfaceHeight(g, [[0, -1], [0, 0], [0, 1], [0, 2]])).toBeCloseTo(0.9, 5);
  });
  it('returns null when nothing is under any point', async () => {
    const { surfaceHeight } = await import('../../src/core/fit');
    expect(surfaceHeight(new THREE.Group(), [[0, 0]])).toBeNull();
  });
});
