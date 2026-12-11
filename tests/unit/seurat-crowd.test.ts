import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { CROWD, BANK_X, STROLL, besidePath } from '../../src/worlds/seurat/crowd';
import type { Vec3 } from '../../src/core/types';

const manifest = JSON.parse(readFileSync('public/models/manifest.json', 'utf8')) as Record<string, Record<string, { animations: string[] }>>;

/** Distance in the ground plane from (x, z) to a polyline. */
function toPath(x: number, z: number, path: Vec3[]): number {
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const [ax, , az] = path[i - 1], [bx, , bz] = path[i];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - (ax + t * dx), z - (az + t * dz)));
  }
  return best;
}

// where the avatar lands: spawnFor(startPose) of the Seurat world
const LANDING = [0.41, 1.73];

describe('La Grande Jatte crowd', () => {
  it('has the painting\'s many people: at least 30 figures', () => {
    expect(CROWD.length).toBeGreaterThanOrEqual(30);
  });

  it('everyone is on the island, and every walk stays on it', () => {
    for (const f of CROWD) {
      expect(f.pos[0], f.model).toBeGreaterThan(BANK_X + 0.4);
      for (const p of f.path ?? []) expect(p[0], f.model).toBeGreaterThan(BANK_X + 0.4);
    }
  });

  it('no two figures stand closer than 0.7 m', () => {
    for (let i = 0; i < CROWD.length; i++)
      for (let j = i + 1; j < CROWD.length; j++) {
        const d = Math.hypot(CROWD[i].pos[0] - CROWD[j].pos[0], CROWD[i].pos[1] - CROWD[j].pos[1]);
        expect(d, `${i} ${CROWD[i].model} / ${j} ${CROWD[j].model}`).toBeGreaterThanOrEqual(0.7);
      }
  });

  it('nobody stands in the strolling couple\'s way or on the landing spot', () => {
    const lady = besidePath(STROLL, 0.75);
    for (const [i, f] of CROWD.entries()) {
      if (f.path) continue;
      expect(toPath(f.pos[0], f.pos[1], STROLL), `${i} ${f.model}`).toBeGreaterThan(1.2);
      expect(toPath(f.pos[0], f.pos[1], lady), `${i} ${f.model}`).toBeGreaterThan(1.2);
      expect(Math.hypot(f.pos[0] - LANDING[0], f.pos[1] - LANDING[1]), `${i} ${f.model}`).toBeGreaterThan(2.5);
    }
  });

  it('every figure uses a model and a motion that exist', () => {
    for (const f of CROWD) expect(manifest.seurat[f.model]?.animations, `${f.model} ${f.clip}`).toContain(f.clip);
  });
});

describe('holdTime: seated figures stay seated', () => {
  it('drifts only inside the clip window chosen by eye (sit 68–88 %, recline 62–76 %)', async () => {
    const { holdTime, HOLD } = await import('../../src/worlds/seurat/crowd');
    expect(HOLD.sit).toEqual([0.68, 0.88]);
    expect(HOLD.recline).toEqual([0.62, 0.76]);
    let lo = Infinity, hi = -Infinity;
    for (let t = 0; t < 60; t += 0.1) {
      const x = holdTime(HOLD.sit, 3.3, t, 1.2);
      lo = Math.min(lo, x); hi = Math.max(hi, x);
    }
    expect(lo).toBeGreaterThanOrEqual(0.68 * 3.3 - 1e-9);
    expect(hi).toBeLessThanOrEqual(0.88 * 3.3 + 1e-9);
    expect(hi - lo).toBeGreaterThan(0.5); // it does move
  });
});
