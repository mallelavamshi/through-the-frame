import { describe, it, expect } from 'vitest';
import { detectWebGL, pickQuality } from '../../src/core/quality';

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
  it('a small machine (4 GB, 4 cores) gets cheap effects at pixel ratio 1', () => {
    expect(pickQuality({ dpr: 2, renderer: 'Intel(R) UHD Graphics', deviceMemory: 4, hardwareConcurrency: 4 })).toEqual({ pixelRatio: 1, postFx: 'cheap' });
  });
  it('a well-equipped machine (8 GB, 8 cores) keeps full effects at up to 1.5', () => {
    expect(pickQuality({ dpr: 2, renderer: 'Intel(R) UHD Graphics', deviceMemory: 8, hardwareConcurrency: 8 })).toEqual({ pixelRatio: 1.5, postFx: 'full' });
  });
  it('never exceeds the device pixel ratio or 1.5', () => {
    for (const dpr of [0.75, 1, 1.25, 2, 3]) {
      for (const [mem, cores] of [[2, 2], [4, 4], [8, 8], [undefined, undefined]] as const) {
        const q = pickQuality({ dpr, renderer: 'GPU', deviceMemory: mem, hardwareConcurrency: cores });
        expect(q.pixelRatio).toBeLessThanOrEqual(Math.min(dpr, 1.5));
      }
    }
  });
});

describe('detectWebGL', () => {
  it('is false when no canvas can give a WebGL context', () => {
    const make = () => ({ getContext: () => null }) as unknown as HTMLCanvasElement;
    expect(detectWebGL(make)).toBe(false);
  });
  it('is true when a canvas gives a webgl2 context', () => {
    const make = () => ({ getContext: (k: string) => (k === 'webgl2' ? {} : null) }) as unknown as HTMLCanvasElement;
    expect(detectWebGL(make)).toBe(true);
  });
});

describe('detectWebGL with only WebGL1', () => {
  it('is false when the browser offers only WebGL1 (three.js needs WebGL2)', () => {
    const make = () => ({ getContext: (k: string) => (k === 'webgl' ? {} : null) }) as unknown as HTMLCanvasElement;
    expect(detectWebGL(make)).toBe(false);
  });
});
