import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const files = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));

// The project is "V2Fun Museum", served from mallelavamshi.github.io/v2fun-museum/ (renamed from "Through the Frame")
describe('the project name', () => {
  it('is V2Fun Museum in the page title and link previews, at the new address', () => {
    const html = fs.readFileSync('index.html', 'utf8');
    expect(html).toMatch(/<title>V2Fun Museum\b/);
    expect(html).toContain('<meta property="og:title" content="V2Fun Museum');
    expect(html).toContain('https://mallelavamshi.github.io/v2fun-museum/og.jpg');
    expect(fs.readFileSync('vite.config.ts', 'utf8')).toContain("base: '/v2fun-museum/'");
  });

  it('leaves no trace of the old name in what ships', () => {
    const shipped = ['index.html', 'README.md', ...files('src')];
    const stale = shipped.filter((f) => /through[\s-]+the[\s-]+frame|'THROUGH'/i.test(fs.readFileSync(f, 'utf8')));
    expect(stale).toEqual([]);
  });
});
