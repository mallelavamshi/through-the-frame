import type { CameraPose, Vec3 } from './types';

export function easeInOutCubic(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export function lerpPose(a: CameraPose, b: CameraPose, t: number): CameraPose {
  if (t <= 0) return { position: [...a.position], target: [...a.target], fov: a.fov };
  if (t >= 1) return { position: [...b.position], target: [...b.target], fov: b.fov };
  return { position: lerp3(a.position, b.position, t), target: lerp3(a.target, b.target, t), fov: lerp(a.fov, b.fov, t) };
}

/**
 * Camera pose that looks straight at a flat rectangle (a painting) so it fills the viewport.
 * Distance is whichever of height-fit and width-fit is larger for this aspect ratio.
 */
export function framePose(
  center: Vec3, normal: Vec3, width: number, height: number, fov: number, aspect: number, margin = 1.05,
): CameraPose {
  const t = Math.tan((fov * Math.PI) / 360);
  const dH = (height * margin) / 2 / t;
  const dW = (width * margin) / 2 / (t * aspect);
  const d = Math.max(dH, dW);
  const n = Math.hypot(...normal) || 1;
  const position: Vec3 = [center[0] + (normal[0] / n) * d, center[1] + (normal[1] / n) * d, center[2] + (normal[2] / n) * d];
  return { position, target: [...center], fov };
}
