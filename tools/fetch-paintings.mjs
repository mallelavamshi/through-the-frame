// Finds public-domain scans of the three paintings on Wikimedia Commons, verifies the licence,
// downloads a <= 4000 px rendition and resizes to 2048 px long edge with ffmpeg.
// Usage: node tools/fetch-paintings.mjs [--list]
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const UA = 'through-the-frame-build/0.1 (hackathon art project; contact via repo)';
const API = 'https://commons.wikimedia.org/w/api.php';
const TARGETS = {
  vangogh: { search: 'Van Gogh Road with Cypress and Star 1890 Kröller-Müller', file: process.env.VANGOGH_FILE },
  hokusai: { search: 'Hokusai Great Wave off Kanagawa Metropolitan Museum', file: process.env.HOKUSAI_FILE },
  seurat: { search: 'Seurat A Sunday on La Grande Jatte Art Institute of Chicago', file: process.env.SEURAT_FILE },
};
const list = process.argv.includes('--list');

async function api(params) {
  const u = new URL(API);
  for (const [k, v] of Object.entries({ format: 'json', origin: '*', ...params })) u.searchParams.set(k, v);
  const r = await fetch(u, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error(`${r.status} ${u}`);
  return r.json();
}

async function info(title) {
  const j = await api({ action: 'query', titles: title, prop: 'imageinfo', iiprop: 'url|size|extmetadata|mime', iiurlwidth: '4000' });
  const page = Object.values(j.query.pages)[0];
  return page.imageinfo?.[0];
}

const isPD = (ii) => {
  const m = ii.extmetadata ?? {};
  const s = `${m.License?.value ?? ''} ${m.LicenseShortName?.value ?? ''} ${m.UsageTerms?.value ?? ''}`.toLowerCase();
  return /public domain|pd-|^pd|cc0/.test(s);
};

const sources = [];
for (const [id, t] of Object.entries(TARGETS)) {
  let title = t.file ? `File:${t.file}` : null;
  if (!title || list) {
    const s = await api({ action: 'query', list: 'search', srsearch: t.search + ' filetype:bitmap', srnamespace: '6', srlimit: '8' });
    if (list) {
      console.log(`\n== ${id}`);
      for (const h of s.query.search) {
        const ii = await info(h.title);
        console.log(`${h.title} | ${ii?.width}x${ii?.height} | ${ii?.mime} | PD=${ii ? isPD(ii) : '?'}`);
      }
      continue;
    }
    title = s.query.search[0].title;
  }
  const ii = await info(title);
  if (!ii) throw new Error(`no imageinfo for ${title}`);
  if (!isPD(ii)) throw new Error(`${title} is not marked public domain`);
  const src = ii.thumburl ?? ii.url;
  const buf = Buffer.from(await (await fetch(src, { headers: { 'User-Agent': UA } })).arrayBuffer());
  mkdirSync('raw/paintings', { recursive: true });
  const rawPath = `raw/paintings/${id}-src.jpg`;
  writeFileSync(rawPath, buf);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', rawPath, '-vf', "scale='if(gt(iw,ih),2048,-2)':'if(gt(iw,ih),-2,2048)':flags=lanczos", '-q:v', '3', `public/paintings/${id}.jpg`]);
  console.log(`${id}: ${title} (${ii.width}x${ii.height}, ${(buf.length / 1e6).toFixed(1)} MB) -> public/paintings/${id}.jpg`);
  sources.push(`- **${id}**: [${title}](${ii.descriptionurl}) — ${ii.extmetadata?.LicenseShortName?.value ?? 'Public domain'}`);
}
if (!list) writeFileSync('public/paintings/SOURCES.md', `# Painting sources (Wikimedia Commons, public domain)\n\n${sources.join('\n')}\n`);
