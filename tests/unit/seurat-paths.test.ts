import { describe, it, expect } from 'vitest';
import { besidePath, pathLength } from '../../src/worlds/seurat/SeuratWorld';
import type { Vec3 } from '../../src/core/types';

describe('walking paths', () => {
  it('pathLength sums the ground-plane segments', () => {
    expect(pathLength([[0, 0, 0], [3, 0, 4], [3, 5, 4]])).toBeCloseTo(5);
  });

  it('besidePath keeps a companion on the walker\'s left', () => {
    // walking towards -x, the left hand is towards +z
    const p = besidePath([[0, 0, 0], [-4, 0, 0]], 1);
    expect(p[0]).toEqual([0, 0, 1]);
    expect(p[1]).toEqual([-4, 0, 1]);
  });

  it('besidePath of a closed loop stays closed and runs outside it when the left is outside', () => {
    const loop: Vec3[] = [[0, 0, 0], [-4, 0, 0], [-4, 0, -4], [0, 0, -4], [0, 0, 0]];
    const p = besidePath(loop, 0.5);
    expect(p[0]).toEqual(p[p.length - 1]);
    expect(pathLength(p)).toBeGreaterThan(pathLength(loop));
  });
});
