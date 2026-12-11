import { describe, it, expect } from 'vitest';
import { introPose, doorOpen, MUSEUM, INTRO } from '../../src/gallery/Museum';

const START = { position: [0, 1.6, 3.4] as [number, number, number], target: [0, 1.6, -4.5] as [number, number, number], fov: 55 };

describe('the drone shot', () => {
  it('opens on the whole facade from the plaza and ends exactly on the gallery start view', () => {
    const a = introPose(0, START);
    expect(a.position[2]).toBeGreaterThan(MUSEUM.facadeZ + 25);
    expect(a.target[2]).toBeCloseTo(MUSEUM.facadeZ, 0);
    expect(introPose(1, START)).toEqual(START);
  });

  it('always flies forward and never dips into the steps or the plaza', () => {
    let prevZ = Infinity;
    for (let i = 0; i <= 200; i++) {
      const p = introPose(i / 200, START).position;
      expect(p[2]).toBeLessThanOrEqual(prevZ + 1e-9);
      prevZ = p[2];
      expect(p[1]).toBeGreaterThan(MUSEUM.groundAt(p[2]) + 0.9);
    }
  });

  it('passes through the middle of the doorways', () => {
    for (let i = 0; i <= 200; i++) {
      const p = introPose(i / 200, START).position;
      if (Math.abs(p[2] - MUSEUM.facadeZ) < 0.5 || Math.abs(p[2] - MUSEUM.galleryDoorZ) < 0.5) {
        expect(Math.abs(p[0])).toBeLessThan(0.6);
        expect(p[1]).toBeLessThan(MUSEUM.doorHeight - 0.5);
      }
    }
  });

  it('the doors are shut while far, swing open as the drone comes up the steps, and are open before it reaches them', () => {
    expect(doorOpen(MUSEUM.facadeZ + 20)).toBe(0);
    expect(doorOpen(MUSEUM.facadeZ + 2.5)).toBe(1);
    expect(doorOpen(MUSEUM.facadeZ + 8)).toBeGreaterThan(0);
    expect(doorOpen(MUSEUM.facadeZ + 8)).toBeLessThan(1);
  });

  it('holds on the facade briefly, then glides in about six seconds (nobody waits long to get in)', () => {
    // the facade waits a moment for the click that unlocks sound, then flies in on its own if none comes
    expect(INTRO.wait).toBeGreaterThanOrEqual(3);
    expect(INTRO.wait).toBeLessThanOrEqual(4);
    expect(INTRO.glide).toBeGreaterThanOrEqual(5.5);
    expect(INTRO.glide).toBeLessThanOrEqual(6.5);
  });
});
