import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
// @ts-expect-error plain ESM tool without type declarations
import { readLevels, voices, filterGraph } from '../../tools/make-video.mjs';

const { levels, master } = readLevels(readFileSync('src/core/Sound.ts', 'utf8'));

describe('demo soundtrack', () => {
  it("reads the app's own gain table", () => {
    expect(levels.vg_night).toBeCloseTo(0.78);
    expect(levels.se_horn).toBeCloseTo(0.13);
    expect(master).toBeCloseTo(0.8);
  });
  it('turns the log into beds that crossfade, footstep runs and one-shots', () => {
    const v = voices([
      { t: 0, type: 'place', place: 'plaza', beds: [['plaza', 1]] },
      { t: 10, type: 'place', place: 'gallery', beds: [['gallery', 1]] },
      { t: 20, type: 'place', place: 'hokusai', beds: [['hk_sea', 1], ['hk_boat', 1]] },
      { t: 25, type: 'walk', on: true, name: 'hk_steps' },
      { t: 28, type: 'walk', on: false, name: 'hk_steps' },
      { t: 30, type: 'shot', name: 'hk_crash', gain: 1, pan: 0 },
    ], 40, levels);
    const plaza = v.find((x: { name: string }) => x.name === 'plaza');
    expect(plaza).toMatchObject({ start: 0, len: 11.5, loop: true });
    expect(v.filter((x: { start: number; loop: boolean }) => x.start === 20 && x.loop).map((x: { name: string }) => x.name).sort()).toEqual(['hk_boat', 'hk_sea']);
    expect(v.find((x: { name: string }) => x.name === 'hk_sea').len).toBe(20);
    expect(v.find((x: { name: string }) => x.name === 'hk_steps')).toMatchObject({ start: 25, len: 3 });
    expect(v.find((x: { name: string }) => x.name === 'hk_crash')).toMatchObject({ start: 30, len: null, loop: false, gain: levels.hk_crash });
  });
  it('plays a place once even when it is reported twice in a row (the audio unlock re-reports it)', () => {
    const v = voices([
      { t: 0, type: 'place', place: 'plaza', beds: [['plaza', 1]] },
      { t: 2.5, type: 'place', place: 'plaza', beds: [['plaza', 1]] },
      { t: 8, type: 'place', place: 'gallery', beds: [['gallery', 1]] },
    ], 20, levels);
    const plaza = v.filter((x: { name: string }) => x.name === 'plaza');
    expect(plaza).toHaveLength(1);
    expect(plaza[0]).toMatchObject({ start: 0, len: 9.5 });
  });

  it('rebuilds timestamps after the mix, so the limiter and loudness stages keep the sound after the first bed ends', () => {
    const vs = [
      { name: 'plaza', start: 0, len: 10, gain: 1, loop: true, fadeIn: 1.5, fadeOut: 1.5, pan: 0 },
      { name: 'gallery', start: 8.5, len: 20, gain: 1, loop: true, fadeIn: 1.5, fadeOut: 1.5, pan: 0 },
    ];
    const chains = filterGraph(vs, 30, 0.8);
    expect(chains).toHaveLength(3);
    expect(chains.at(-1)).toMatch(/^\[a1\]\[a2\]amix=inputs=2:[^,]*,asetpts=N\/SR\/TB,/);
    expect(chains.at(-1)).toMatch(/loudnorm=I=-16/);
  });
});
