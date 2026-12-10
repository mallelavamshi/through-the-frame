import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';

type Entry = { url: string; bytes: number; animations: string[] };
const manifest: Record<string, Record<string, Entry>> = JSON.parse(readFileSync('public/models/manifest.json', 'utf8'));

/** Assets each world loads. `optional` ones may be absent (code fallback). */
export const EXPECTED: Record<string, { name: string; animations?: string[]; optional?: boolean }[]> = {
  gallery: [{ name: 'bench' }],
  vangogh: [
    { name: 'walker1', animations: ['walk', 'wave'] },
    { name: 'walker2', animations: ['walk', 'wave'] },
    { name: 'cypress' }, { name: 'inn' }, { name: 'cart' }, { name: 'horse' },
  ],
  hokusai: [
    { name: 'boat' },
    { name: 'rower1', animations: ['row', 'brace'] },
    { name: 'rower2', animations: ['row', 'brace'] },
    { name: 'rower3', animations: ['row', 'brace'] },
    { name: 'fuji', optional: true },
  ],
  seurat: [
    { name: 'parasol_lady', animations: ['stroll', 'wave'] },
    { name: 'tophat_man', animations: ['stroll', 'wave'] },
    { name: 'fisher', animations: ['fish', 'idle'] },
    { name: 'girl', animations: ['skip', 'wave'] },
    { name: 'tree1' }, { name: 'tree2' }, { name: 'dog' }, { name: 'monkey' }, { name: 'sailboat' },
  ],
};

describe('models manifest', () => {
  it('every entry points at an existing file with matching size', () => {
    for (const world of Object.values(manifest)) {
      for (const e of Object.values(world)) {
        expect(existsSync(`public/${e.url}`), e.url).toBe(true);
        expect(readFileSync(`public/${e.url}`).byteLength).toBe(e.bytes);
      }
    }
  });
  it('total payload stays within 40 MB', () => {
    const total = Object.values(manifest).flatMap((w) => Object.values(w)).reduce((a, e) => a + e.bytes, 0);
    expect(total).toBeLessThanOrEqual(40 * 1024 * 1024);
  });
  for (const [world, assets] of Object.entries(EXPECTED)) {
    for (const a of assets) {
      it(`${world}.${a.name} is present${a.animations ? ` with ${a.animations.join(', ')}` : ''}`, () => {
        const e = manifest[world]?.[a.name];
        if (a.optional && !e) return;
        expect(e, `${world}.${a.name}`).toBeDefined();
        for (const clip of a.animations ?? []) expect(e!.animations).toContain(clip);
      });
    }
  }
});
