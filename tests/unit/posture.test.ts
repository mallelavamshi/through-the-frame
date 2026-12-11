import { describe, it, expect } from 'vitest';
// @ts-expect-error plain JS tool
import { lean } from '../../tools/lean.mjs';

// Everyone who walks in the app walks upright, looking where they go, not hunched over staring at the floor (the
// first library walk had the head bowed 50° and the neck 34°).
describe('walking posture', () => {
  for (const model of ['museum/visitor', 'vangogh/walker1', 'vangogh/walker2', 'avatar/standin']) {
    it(`${model} walks upright`, async () => {
      const r = (await lean(`public/models/${model}.glb`)) as Record<string, { back: number; neck: number; head: number }>;
      expect(r.walk, 'has a walk clip').toBeDefined();
      expect(Math.abs(r.walk.back)).toBeLessThan(8);
      expect(Math.abs(r.walk.neck)).toBeLessThan(15);
      expect(Math.abs(r.walk.head)).toBeLessThan(15);
    }, 120_000);
  }
});
