import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { WORLD_INFO } from '../../src/content/worlds';
import type { WorldId } from '../../src/core/types';

/** Read width/height from a baseline or progressive JPEG's SOF marker. */
function jpegSize(path: string): { w: number; h: number } {
  const b = readFileSync(path);
  let i = 2;
  while (i < b.length) {
    const marker = b[i + 1];
    const len = b.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    }
    i += 2 + len;
  }
  throw new Error('no SOF in ' + path);
}

const IDS: WorldId[] = ['vangogh', 'hokusai', 'seurat'];

describe('WORLD_INFO', () => {
  for (const id of IDS) {
    it(`${id} has complete placard text`, () => {
      const w = WORLD_INFO[id];
      for (const k of ['title', 'artist', 'year', 'museum'] as const) expect(w[k].length).toBeGreaterThan(0);
    });
    it(`${id} aspect matches its painting file within 2%`, () => {
      const { w, h } = jpegSize(`public/${WORLD_INFO[id].painting}`);
      expect(Math.abs(WORLD_INFO[id].aspect - w / h) / (w / h)).toBeLessThan(0.02);
    });
  }
});

describe('titleLines', () => {
  it('gives each painting a title line and an artist · year line for its wall board', async () => {
    const { titleLines } = await import('../../src/content/worlds');
    expect(titleLines('vangogh')).toEqual(['Road with Cypress and Star', 'Vincent van Gogh · 1890']);
    expect(titleLines('hokusai')).toEqual(['Under the Wave off Kanagawa', 'Katsushika Hokusai · c. 1830–32']);
    expect(titleLines('seurat')).toEqual(['A Sunday on La Grande Jatte', 'Georges Seurat · 1884–86']);
  });
});
