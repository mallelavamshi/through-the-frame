import type { Quality } from './types';

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/** Render settings for this device: software GL gets half resolution and cheap post effects. */
export function pickQuality(hints: { dpr: number; renderer: string; override?: 'full' | 'cheap' | null }): Quality {
  const software = SOFTWARE.test(hints.renderer);
  const postFx = hints.override ?? (software ? 'cheap' : 'full');
  const pixelRatio = software && !hints.override ? 0.5 : Math.min(hints.dpr, 1.5);
  return { pixelRatio, postFx };
}

/** The renderer string WebGL reports (unmasked when the browser allows it). */
export function rendererName(gl: WebGLRenderingContext | WebGL2RenderingContext): string {
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
}

/** Set once at startup by main.ts; read by post-effect builders. */
export const quality: Quality = { pixelRatio: 1, postFx: 'full' };
