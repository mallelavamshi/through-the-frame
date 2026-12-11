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

describe('recording the mix (demo video)', () => {
  it('a recorder hears every place change, footstep toggle, one-shot and timed extra, with no audio device', async () => {
    const { Sound } = await import('../../src/core/Sound');
    const s = new Sound();
    const ev: unknown[] = [];
    s.record((e) => ev.push(e));
    s.setPlace('vangogh');
    s.setWalking(true);
    s.setWalking(true);
    s.setWalking(false);
    s.oneShot('land', 0.5, 0.2);
    for (let i = 0; i < 60 * 60; i++) s.update(1 / 60);
    expect(ev.slice(0, 4)).toEqual([
      { type: 'place', place: 'vangogh', beds: [['vg_night', 1]] },
      { type: 'walk', on: true, name: 'vg_steps' },
      { type: 'walk', on: false, name: 'vg_steps' },
      { type: 'shot', name: 'land', gain: 0.5, pan: 0.2 },
    ]);
    // a minute on the road: the horse goes by at least once
    expect(ev.some((e) => (e as { name?: string }).name === 'vg_horse')).toBe(true);
  });
});

describe('recording from mid-scene', () => {
  it('a recorder attached after the place was set hears that place first', async () => {
    const { Sound } = await import('../../src/core/Sound');
    const s = new Sound();
    s.setPlace('plaza');
    const ev: unknown[] = [];
    s.record((e) => ev.push(e));
    expect(ev).toEqual([{ type: 'place', place: 'plaza', beds: [['plaza', 1]] }]);
  });
});

describe('a hidden tab', () => {
  it('goes quiet while the tab is hidden (footsteps stop, the audio pauses) and plays again when it is shown', async () => {
    const { Sound } = await import('../../src/core/Sound');
    // footsteps stop, even before there is any audio device
    const s = new Sound();
    const ev: unknown[] = [];
    s.record((e) => ev.push(e));
    s.setPlace('vangogh');
    s.setWalking(true);
    s.setHidden(true);
    expect(ev.at(-1)).toEqual({ type: 'walk', on: false, name: 'vg_steps' });
    // and the audio device pauses and resumes with the tab
    const calls: string[] = [];
    const g = globalThis as { AudioContext?: unknown };
    const had = g.AudioContext;
    g.AudioContext = class {
      state = 'running';
      currentTime = 0;
      destination = {};
      createGain() { return { gain: { value: 0 }, connect() {} }; }
      suspend() { calls.push('suspend'); this.state = 'suspended'; return Promise.resolve(); }
      resume() { calls.push('resume'); this.state = 'running'; return Promise.resolve(); }
    };
    try {
      const t = new Sound();
      t.setHidden(false);
      expect(t.unlocked).toBe(false); // showing the tab is not a gesture: no audio before the first click
      t.unlock();
      t.setHidden(true);
      t.setHidden(false);
      expect(calls).toEqual(['suspend', 'resume']);
    } finally {
      g.AudioContext = had;
    }
  });
});
