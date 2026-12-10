/** Resolve a path under public/ against the deployed base URL (GitHub Pages sub-path). */
export const url = (p: string): string => import.meta.env.BASE_URL + p.replace(/^\//, '');
