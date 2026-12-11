import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { LEVELS, bedFor, stepsFor, loopBounds, type Place } from '../../src/core/Sound';

const PLACES: Place[] = ['plaza', 'gallery', 'vangogh', 'hokusai', 'seurat'];

describe('sound map', () => {
  it('every place has an ambience bed; worlds have their own footsteps', () => {
    for (const p of PLACES) expect(bedFor(p).length).toBeGreaterThan(0);
    expect(bedFor('hokusai').map(([n]) => n)).toEqual(['hk_sea', 'hk_boat']);
    expect(bedFor('seurat').map(([n]) => n)).toEqual(['se_park']);
    expect(stepsFor('vangogh')).toBe('vg_steps');
    expect(stepsFor('seurat')).toBe('se_steps');
    expect(stepsFor('hokusai')).toBe('hk_steps');
    expect(stepsFor('gallery')).toBe('gallery_steps');
    expect(stepsFor('plaza')).toBeNull();
  });

  it('every sound it can play has a level and a file in public/audio', () => {
    const used = new Set<string>(Object.keys(LEVELS));
    for (const p of PLACES) {
      for (const [n] of bedFor(p)) used.add(n);
      const s = stepsFor(p);
      if (s) used.add(s);
    }
    for (const n of used) {
      expect(LEVELS[n], n).toBeGreaterThan(0);
      expect(existsSync(`public/audio/${n}.mp3`), n).toBe(true);
    }
  });
});

describe('loopBounds', () => {
  it('skips the silent padding MP3 adds at both ends, so loops do not click', () => {
    const rate = 1000;
    const data = new Float32Array(1000);
    for (let i = 50; i < 960; i++) data[i] = Math.sin(i) * 0.5;
    const b = loopBounds(data, rate);
    expect(b.start).toBeCloseTo(0.05, 2);
    expect(b.end).toBeCloseTo(0.96, 2);
  });
  it('falls back to the whole buffer when everything is silent', () => {
    expect(loopBounds(new Float32Array(500), 1000)).toEqual({ start: 0, end: 0.5 });
  });
});

describe('now-and-then sounds', () => {
  it("a horse passes on Van Gogh's road, and the horn player on La Grande Jatte plays now and then", async () => {
    const { extraFor } = await import('../../src/core/Sound');
    expect(extraFor('vangogh')?.name).toBe('vg_horse');
    const horn = extraFor('seurat');
    expect(horn?.name).toBe('se_horn');
    expect(horn!.every[0]).toBeGreaterThanOrEqual(20);
    expect(horn!.every[1]).toBeLessThanOrEqual(60);
    expect(extraFor('gallery')).toBeUndefined();
  });
});
