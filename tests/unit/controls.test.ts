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

describe('follow camera', () => {
  it('sits behind the avatar at the orbit angle, looking at it', async () => {
    const { followPose } = await import('../../src/core/Controls');
    const p = followPose([0, 1.5, 0], 0, 0, 4, 60, 0);
    expect(p.position[0]).toBeCloseTo(0);
    expect(p.position[1]).toBeCloseTo(1.5);
    expect(p.position[2]).toBeCloseTo(4);
    expect(p.target).toEqual([0, 1.5, 0]);
    // raised: higher, and closer horizontally
    const q = followPose([0, 1.5, 0], Math.PI / 2, 0.5, 4, 60, 0);
    expect(q.position[0]).toBeCloseTo(4 * Math.cos(0.5));
    expect(q.position[1]).toBeCloseTo(1.5 + 4 * Math.sin(0.5));
    expect(q.position[2]).toBeCloseTo(0);
  });
  it('can aim above the head (lift), so the avatar sits low and the sky fills the frame, without moving the camera', async () => {
    const { followPose } = await import('../../src/core/Controls');
    const plain = followPose([0, 1.5, 0], 0, 0.2, 4, 60, 0);
    const lifted = followPose([0, 1.5, 0], 0, 0.2, 4, 60, 0, 1.2);
    expect(lifted.position).toEqual(plain.position);
    expect(lifted.target).toEqual([0, 2.7, 0]);
  });
  it('never puts the camera under the ground', async () => {
    const { followPose } = await import('../../src/core/Controls');
    const p = followPose([0, 1.5, 0], 0, -1.2, 4, 60, 0);
    expect(p.position[1]).toBeGreaterThanOrEqual(0.3);
  });
});

describe('moveOnDisc', () => {
  it('walks away from the camera (camera yaw 0 → toward -z) and sideways', async () => {
    const { moveOnDisc } = await import('../../src/core/Controls');
    const f = moveOnDisc({ x: 0, z: 0 }, 0, 1, 0, 1, B);
    expect(f.x).toBeCloseTo(0);
    expect(f.z).toBeCloseTo(-1);
    const r = moveOnDisc({ x: 0, z: 0 }, 0, 0, 1, 1, B);
    expect(r.x).toBeCloseTo(1);
    expect(r.z).toBeCloseTo(0);
  });
  it('slides along the edge instead of leaving the disc', async () => {
    const { moveOnDisc } = await import('../../src/core/Controls');
    const p = moveOnDisc({ x: 2.9, z: 0 }, Math.PI / 2, 1, 0, 2, B); // yaw 90°: forward is -x... walking toward +x edge with strafe
    const q = moveOnDisc({ x: 2.95, z: 0 }, 0, 0, 1, 2, B);
    expect(Math.hypot(p.x, p.z)).toBeLessThanOrEqual(3 + 1e-9);
    expect(Math.hypot(q.x, q.z)).toBeLessThanOrEqual(3 + 1e-9);
  });
});
