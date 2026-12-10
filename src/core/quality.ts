import type { Quality } from './types';

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

export interface QualityHints {
  dpr: number;
  renderer: string;
  /** navigator.deviceMemory (GB, rounded by the browser), when known. */
  deviceMemory?: number;
  /** navigator.hardwareConcurrency, when known. */
  hardwareConcurrency?: number;
  override?: 'full' | 'cheap' | null;
}

/**
 * Render settings for this device: software GL gets half resolution and cheap post effects; a small
 * machine (≤ 4 GB and ≤ 4 cores) gets cheap effects at pixel ratio 1; everything else full effects.
 * The pixel ratio never exceeds min(devicePixelRatio, 1.5).
 */
export function pickQuality(hints: QualityHints): Quality {
  const cap = Math.min(hints.dpr, 1.5);
  if (hints.override) return { pixelRatio: cap, postFx: hints.override };
  if (SOFTWARE.test(hints.renderer)) return { pixelRatio: Math.min(0.5, cap), postFx: 'cheap' };
  const small = (hints.deviceMemory ?? 8) <= 4 && (hints.hardwareConcurrency ?? 8) <= 4;
  return small ? { pixelRatio: Math.min(1, cap), postFx: 'cheap' } : { pixelRatio: cap, postFx: 'full' };
}

/** Whether this browser can give us WebGL at all (checked before creating the renderer, which throws). */
export function detectWebGL(makeCanvas: () => HTMLCanvasElement = () => document.createElement('canvas')): boolean {
  try {
    const c = makeCanvas();
    return !!(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** The renderer string WebGL reports (unmasked when the browser allows it). */
export function rendererName(gl: WebGLRenderingContext | WebGL2RenderingContext): string {
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
}

/** Set once at startup by main.ts; read by post-effect builders. */
export const quality: Quality = { pixelRatio: 1, postFx: 'full' };
