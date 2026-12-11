import { describe, it, expect } from 'vitest';
import { TIMELINE, DEMO_LENGTH, cuesBetween, type Cue } from '../../src/demo/timeline';

const HOTSPOTS: Record<string, string[]> = {
  vangogh: ['cypress', 'star', 'wayfarers'],
  hokusai: ['wave', 'fuji', 'rowers'],
  seurat: ['pointillism', 'monkey', 'couple', 'girl', 'fisher'],
};

describe('demo timeline', () => {
  it('runs 2:00–2:45, in time order, opening on the museum click within 3 s', () => {
    expect(DEMO_LENGTH).toBeGreaterThanOrEqual(120);
    expect(DEMO_LENGTH).toBeLessThanOrEqual(165);
    for (let i = 1; i < TIMELINE.length; i++) expect(TIMELINE[i].at).toBeGreaterThanOrEqual(TIMELINE[i - 1].at);
    expect(TIMELINE[0].do).toBe('intro-click');
    expect(TIMELINE[0].at).toBeLessThanOrEqual(3);
    expect(TIMELINE[TIMELINE.length - 1].at).toBeLessThan(DEMO_LENGTH);
  });

  it('visits all three worlds, leaving each before the next, and only uses hotspots of the world it is in', () => {
    let inside: string | null = null;
    const visited: string[] = [];
    for (const c of TIMELINE) {
      if (c.do === 'enter') { expect(inside).toBeNull(); inside = c.world; visited.push(c.world); }
      if (c.do === 'exit') { expect(inside).not.toBeNull(); inside = null; }
      if (c.do === 'hotspot') expect(HOTSPOTS[inside!]).toContain(c.id);
      if (c.do === 'orbit' || c.do === 'behind') expect(inside).not.toBeNull();
    }
    expect(inside).toBeNull();
    expect(visited.sort()).toEqual(['hokusai', 'seurat', 'vangogh']);
  });

  it('keeps captions short, says what V2Fun made, and claims no motion capture of the creator', () => {
    const caps = TIMELINE.filter((c): c is Extract<Cue, { do: 'caption' }> => c.do === 'caption').map((c) => c.text).filter((t): t is string => !!t);
    expect(caps.length).toBeGreaterThanOrEqual(5);
    for (const t of caps) expect(t.length).toBeLessThanOrEqual(80);
    expect(caps.some((t) => /V2Fun/.test(t))).toBe(true);
    expect(caps.join(' ')).not.toMatch(/my own|motion capture|mocap/i);
  });

  it('cuesBetween returns the cues in (t0, t1]', () => {
    const at = (t: number) => cuesBetween(TIMELINE, t - 1 / 30, t);
    const first = TIMELINE[0];
    expect(at(first.at)).toContain(first);
    expect(cuesBetween(TIMELINE, first.at, first.at + 1e-6)).not.toContain(first);
  });
});
