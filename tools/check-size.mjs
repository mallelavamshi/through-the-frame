// Fails the build when dist/ breaks the size budget (run after `npm run build`).
import { readdir, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { BUDGET, sizeReport } from './size.mjs';

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push({ path: relative('dist', p).replaceAll('\\', '/'), bytes: (await stat(p)).size });
  }
  return out;
}
const r = sizeReport(await walk('dist'));
const mb = (b) => `${(b / 1024 / 1024).toFixed(1)} MB`;
console.log(`critical path ${mb(r.critical)} (budget ${mb(BUDGET.critical)}), total ${mb(r.total)} (budget ${mb(BUDGET.total)})`);
if (!r.ok) { console.error('size budget exceeded'); process.exit(1); }
