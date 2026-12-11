// What a first visit downloads (the critical path) versus everything deployed.
const MB = 1024 * 1024;
export const BUDGET = { critical: 8 * MB, total: 40 * MB };

/** Chunks only fetched on demand: one per world, and the stills capture mode. */
const LAZY_CODE = /^assets\/(VanGoghWorld|HokusaiWorld|SeuratWorld|StubWorld|capture|Character)-/;

/** files: [{ path (relative to dist, forward slashes), bytes }] */
export function sizeReport(files) {
  const critical = files.filter(({ path }) =>
    path === 'index.html' ||
    (path.startsWith('assets/') && /\.(js|css)$/.test(path) && !LAZY_CODE.test(path)) ||
    /^paintings\/.+\.(jpe?g|png|webp)$/.test(path) ||
    path === 'models/manifest.json' ||
    path.startsWith('models/gallery/') ||
    // the museum's props are in the arrival shot
    path.startsWith('models/museum/'));
  const sum = (list) => list.reduce((s, f) => s + f.bytes, 0);
  const report = { critical: sum(critical), total: sum(files), criticalFiles: critical.map((f) => f.path) };
  return { ...report, ok: report.critical <= BUDGET.critical && report.total <= BUDGET.total };
}
