import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';

type Entry = { url: string; bytes: number; animations: string[] };
const manifest: Record<string, Record<string, Entry>> = JSON.parse(readFileSync('public/models/manifest.json', 'utf8'));

/** Assets each world loads. `optional` ones may be absent (code fallback). Extended as Task 5 lands assets. */
export const EXPECTED: Record<string, { name: string; animations?: string[]; optional?: boolean }[]> = {
  vangogh: [{ name: 'walker1', animations: ['walk', 'wave'] }],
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
