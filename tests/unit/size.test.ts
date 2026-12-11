import { describe, it, expect } from 'vitest';
// @ts-expect-error plain ESM tool without type declarations
import { sizeReport } from '../../tools/size.mjs';

const MB = 1024 * 1024;
const files = [
  { path: 'index.html', bytes: 2_000 },
  { path: 'assets/index-abc.js', bytes: 6_000 },
  { path: 'assets/app-abc.js', bytes: 40_000 },
  { path: 'assets/fit-abc.js', bytes: 700_000 },
  { path: 'assets/index-abc.css', bytes: 5_000 },
  { path: 'assets/VanGoghWorld-abc.js', bytes: 25_000 },
  { path: 'assets/capture-abc.js', bytes: 2_000 },
  { path: 'paintings/vangogh.jpg', bytes: 1.7 * MB },
  { path: 'models/manifest.json', bytes: 4_000 },
  { path: 'models/gallery/bench.glb', bytes: 0.3 * MB },
  { path: 'models/seurat/tree1.glb', bytes: 1.2 * MB },
  { path: 'behind/seurat-dog-model.webp', bytes: 10_000 },
];

describe('sizeReport', () => {
  it('counts the page, its code, styles, paintings, manifest and gallery models as the critical path', () => {
    const r = sizeReport(files);
    expect(r.critical).toBe(2_000 + 6_000 + 40_000 + 700_000 + 5_000 + 1.7 * MB + 4_000 + 0.3 * MB);
  });
  it('leaves world code, world models and Behind the Frame stills off the critical path but in the total', () => {
    const r = sizeReport(files);
    expect(r.total).toBe(files.reduce((s, f) => s + f.bytes, 0));
    expect(r.criticalFiles).not.toContain('assets/VanGoghWorld-abc.js');
    expect(r.criticalFiles).not.toContain('assets/capture-abc.js');
    expect(r.criticalFiles).not.toContain('models/seurat/tree1.glb');
  });
  it('counts the museum props, seen on arrival, as critical; the avatar, only loaded on entering a world, is not', () => {
    const r = sizeReport([...files, { path: 'models/museum/statue.glb', bytes: 0.5 * MB }, { path: 'models/avatar/standin.glb', bytes: 1 * MB }]);
    expect(r.criticalFiles).toContain('models/museum/statue.glb');
    expect(r.criticalFiles).not.toContain('models/avatar/standin.glb');
  });
  it('flags budgets: 8 MB critical, 40 MB total', () => {
    expect(sizeReport(files).ok).toBe(true);
    expect(sizeReport([...files, { path: 'paintings/huge.jpg', bytes: 9 * MB }]).ok).toBe(false);
    expect(sizeReport([...files, { path: 'models/seurat/huge.glb', bytes: 41 * MB }]).ok).toBe(false);
  });
});
