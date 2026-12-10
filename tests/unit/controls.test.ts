import { describe, it, expect } from 'vitest';
import { clampToBounds, applyLook } from '../../src/core/Controls';

const B = { center: [0, 0] as [number, number], radius: 3, eyeHeight: 1.6 };

describe('clampToBounds', () => {
  it('pulls a point outside the disc back onto its edge', () => {
    const r = clampToBounds({ x: 10, z: 0 }, B);
    expect(r.x).toBeCloseTo(3);
    expect(r.z).toBeCloseTo(0);
  });
  it('leaves a point inside the disc unchanged', () => {
    expect(clampToBounds({ x: 1, z: -1 }, B)).toEqual({ x: 1, z: -1 });
  });
  it('respects an off-centre disc', () => {
    const r = clampToBounds({ x: 5, z: 15 }, { ...B, center: [5, 5] });
    expect(r.x).toBeCloseTo(5);
    expect(r.z).toBeCloseTo(8);
  });
});

describe('applyLook', () => {
  it('clamps pitch to 80 degrees', () => {
    expect(applyLook(0, 0, 0, 10000, 0.002).pitch).toBeCloseTo((80 * Math.PI) / 180, 4);
    expect(applyLook(0, 0, 0, -10000, 0.002).pitch).toBeCloseTo((-80 * Math.PI) / 180, 4);
  });
  it('leaves yaw unbounded (drag right turns view left, Street View style)', () => {
    expect(applyLook(0, 0, 10000, 0, 0.002).yaw).toBeCloseTo(20);
  });
});
