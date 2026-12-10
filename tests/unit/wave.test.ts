import { describe, it, expect } from 'vitest';
import { DEFAULT_SHAPE, faceHeight } from '../../src/worlds/hokusai/wave';

describe('faceHeight', () => {
  const z = -24;
  const H = DEFAULT_SHAPE.height(z);
  const at = (u: number) => faceHeight(DEFAULT_SHAPE.baseX + u * H, z);

  it('is sea level in front of the trough', () => {
    expect(at(1.2)).toBe(0);
  });

  it('passes through the profile points of the lower face', () => {
    // FACE control points (0.62, 0.06) and (0.3, 0.2), in units of the wave height
    expect(at(0.62)).toBeCloseTo(0.06 * H, 1);
    expect(at(0.3)).toBeCloseTo(0.2 * H, 1);
  });

  it('rises steadily from the trough towards the hollow', () => {
    const hs = [1.0, 0.8, 0.6, 0.4, 0.2].map(at);
    for (let i = 1; i < hs.length; i++) expect(hs[i]).toBeGreaterThan(hs[i - 1]);
  });
});
