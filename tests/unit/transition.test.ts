import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { easeInOutCubic, lerpPose, framePose } from '../../src/core/Transition';
import type { CameraPose } from '../../src/core/types';

describe('easeInOutCubic', () => {
  it('maps 0, 0.5, 1 to themselves', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5);
    expect(easeInOutCubic(1)).toBe(1);
  });
});

describe('lerpPose', () => {
  const a: CameraPose = { position: [0, 1, 2], target: [0, 0, 0], fov: 50 };
  const b: CameraPose = { position: [4, 5, 6], target: [1, 1, 1], fov: 70 };
  it('returns a at t=0 and b at t=1', () => {
    expect(lerpPose(a, b, 0)).toEqual(a);
    expect(lerpPose(a, b, 1)).toEqual(b);
  });
});

/** Fraction of the viewport the painting occupies, horizontally and vertically. */
function coverage(pose: CameraPose, aspect: number, w: number, h: number) {
  const cam = new THREE.PerspectiveCamera(pose.fov, aspect, 0.01, 100);
  cam.position.set(...pose.position);
  cam.lookAt(new THREE.Vector3(...pose.target));
  cam.updateMatrixWorld();
  const tr = new THREE.Vector3(w / 2, h / 2, 0).project(cam);
  const bl = new THREE.Vector3(-w / 2, -h / 2, 0).project(cam);
  return { x: (tr.x - bl.x) / 2, y: (tr.y - bl.y) / 2 };
}

describe('framePose fits painting at 16:9 and 1366x768', () => {
  const W = 2, H = 1.6, FOV = 50;
  for (const aspect of [16 / 9, 1366 / 768]) {
    it(`fills the height at aspect ${aspect.toFixed(3)}`, () => {
      const p = framePose([0, 0, 0], [0, 0, 1], W, H, FOV, aspect);
      const c = coverage(p, aspect, W, H);
      expect(c.y).toBeLessThanOrEqual(1);
      expect(c.y).toBeGreaterThanOrEqual(0.9);
      expect(c.x).toBeLessThanOrEqual(1);
    });
  }
  it('fits the width in a tall window (aspect 1)', () => {
    const p = framePose([0, 0, 0], [0, 0, 1], W, H, FOV, 1);
    const c = coverage(p, 1, W, H);
    expect(c.x).toBeLessThanOrEqual(1);
    expect(c.x).toBeGreaterThanOrEqual(0.9);
  });
  it('places the camera in front of the painting along its normal', () => {
    const p = framePose([1, 2, 3], [1, 0, 0], W, H, FOV, 16 / 9);
    expect(p.position[0]).toBeGreaterThan(1);
    expect(p.position[1]).toBeCloseTo(2);
    expect(p.position[2]).toBeCloseTo(3);
    expect(p.target).toEqual([1, 2, 3]);
  });
});

describe('spawnFor', () => {
  it('puts the avatar a few steps ahead of the landing view, facing the same way, inside the walk disc', async () => {
    const { spawnFor } = await import('../../src/core/SceneManager');
    const s = spawnFor({ position: [0, 1.6, 5], target: [0, 1.6, -10], fov: 60 }, { center: [0, 0], radius: 10, eyeHeight: 1.6 });
    expect(s.at.x).toBeCloseTo(0);
    expect(s.at.z).toBeCloseTo(5 - 2.8);
    expect(Math.abs(s.facing)).toBeCloseTo(Math.PI); // model +z turned to face -z
    const t = spawnFor({ position: [0, 1.6, 5], target: [0, 1.6, -10], fov: 60 }, { center: [0, 5], radius: 1, eyeHeight: 1.6 });
    expect(Math.hypot(t.at.x - 0, t.at.z - 5)).toBeLessThanOrEqual(1 + 1e-9);
  });
});
