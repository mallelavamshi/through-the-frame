import { describe, it, expect } from 'vitest';
import { ResolutionGovernor } from '../../src/core/governor';

/** Feed one second of frames at a steady frame time; return the last ratio change (or null). */
function second(g: ResolutionGovernor, ms: number): number | null {
  let changed: number | null = null;
  for (let t = 0; t < 1000; t += ms) changed = g.sample(ms) ?? changed;
  return changed;
}

describe('ResolutionGovernor', () => {
  it('lowers the render scale step by step while frames are slow, never below the floor', () => {
    const g = new ResolutionGovernor(1.5, 0.6);
    expect(second(g, 40)).toBeCloseTo(1.5 * 0.85, 5);
    for (let i = 0; i < 20; i++) second(g, 40);
    expect(g.ratio).toBeCloseTo(0.6, 5);
  });
  it('raises it again when there is headroom, up to the cap', () => {
    const g = new ResolutionGovernor(1.5, 0.6);
    for (let i = 0; i < 5; i++) second(g, 40);
    const low = g.ratio;
    expect(second(g, 8)).toBeGreaterThan(low);
    for (let i = 0; i < 20; i++) second(g, 8);
    expect(g.ratio).toBe(1.5);
  });
  it('leaves a steady 60 fps alone', () => {
    const g = new ResolutionGovernor(1.25, 0.6);
    for (let i = 0; i < 5; i++) expect(second(g, 16.7)).toBeNull();
    expect(g.ratio).toBe(1.25);
  });
  it('ignores long gaps (hidden tab, loading hitch) instead of treating them as slow frames', () => {
    const g = new ResolutionGovernor(1.5, 0.6);
    for (let i = 0; i < 40; i++) expect(g.sample(1000)).toBeNull();
    expect(g.ratio).toBe(1.5);
  });
});
