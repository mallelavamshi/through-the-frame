import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/** Resolve a path under public/ against the deployed base URL (GitHub Pages sub-path). */
export const url = (p: string): string => import.meta.env.BASE_URL + p.replace(/^\//, '');

let loader: GLTFLoader | null = null;
function gltfLoader(): GLTFLoader {
  if (!loader) {
    loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
  }
  return loader;
}

const cache = new Map<string, Promise<GLTF>>();

/** Load a GLB from public/ (cached). Rejects on HTTP errors so callers can show a failure state. */
export function loadGLB(path: string, onProgress?: (p: number) => void): Promise<GLTF> {
  let p = cache.get(path);
  if (!p) {
    p = gltfLoader().loadAsync(url(path), (e) => {
      if (onProgress && e.total) onProgress(e.loaded / e.total);
    });
    p.catch(() => cache.delete(path));
    cache.set(path, p);
  }
  return p;
}

export interface ManifestEntry { url: string; bytes: number; animations: string[] }
export type Manifest = Record<string, Record<string, ManifestEntry>>;

let manifest: Promise<Manifest> | null = null;
export function loadManifest(): Promise<Manifest> {
  if (!manifest) {
    manifest = fetch(url('models/manifest.json')).then((r) => (r.ok ? r.json() : {}));
  }
  return manifest;
}

/** Load several GLBs, reporting combined progress 0..1. */
export async function loadAll(paths: string[], onProgress: (p: number) => void): Promise<GLTF[]> {
  const prog = new Array(paths.length).fill(0);
  const report = () => onProgress(prog.reduce((a, b) => a + b, 0) / Math.max(1, paths.length));
  return Promise.all(paths.map((path, i) => loadGLB(path, (p) => { prog[i] = p; report(); }).then((g) => { prog[i] = 1; report(); return g; })));
}
