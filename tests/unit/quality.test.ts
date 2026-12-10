import { describe, it, expect } from 'vitest';
import { pickQuality } from '../../src/core/quality';

describe('pickQuality', () => {
  it('caps the pixel ratio at 1.5 on real GPUs and keeps full post effects', () => {
    expect(pickQuality({ dpr: 2, renderer: 'ANGLE (NVIDIA GeForce RTX 3060)' })).toEqual({ pixelRatio: 1.5, postFx: 'full' });
    expect(pickQuality({ dpr: 1, renderer: 'Apple M2' })).toEqual({ pixelRatio: 1, postFx: 'full' });
  });
  it('drops to cheap effects and half resolution on software renderers', () => {
    for (const renderer of ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))', 'llvmpipe (LLVM 15.0.7, 256 bits)', 'Microsoft Basic Render Driver']) {
      expect(pickQuality({ dpr: 1, renderer })).toEqual({ pixelRatio: 0.5, postFx: 'cheap' });
    }
  });
  it('honours an explicit override', () => {
    expect(pickQuality({ dpr: 2, renderer: 'Apple M2', override: 'cheap' }).postFx).toBe('cheap');
    expect(pickQuality({ dpr: 1, renderer: 'SwiftShader', override: 'full' })).toEqual({ pixelRatio: 1, postFx: 'full' });
  });
});
