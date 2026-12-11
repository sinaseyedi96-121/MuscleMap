import type { PoseView } from '../../schema/pose';
import type { V3 } from './vec3';

/**
 * Orthographic camera orbiting the figure.
 * yaw: 0 = in front of the figure, 90 = at the figure's right (the "side" view), 180 = behind, -90 = at its left.
 * pitch: 0 = level, 90 = straight down from above.
 */
export interface Camera {
  yaw: number;
  pitch: number;
}

export const VIEW_CAMERAS: Record<PoseView, Camera> = {
  front: { yaw: 0, pitch: 0 },
  side: { yaw: 90, pitch: 0 },
  back: { yaw: 180, pitch: 0 },
  top: { yaw: 0, pitch: 90 },
  'three-quarter': { yaw: 45, pitch: 20 },
};

/** Pitch limits for free rotation: a little from below, up to straight down. */
export const PITCH_MIN = -15;
export const PITCH_MAX = 90;

export const clampPitch = (p: number) => Math.max(PITCH_MIN, Math.min(PITCH_MAX, p));
/** Yaw folded into (-180, 180]. */
export function wrapYaw(y: number): number {
  let w = ((y % 360) + 360) % 360;
  if (w > 180) w -= 360;
  return w;
}

export const sameCamera = (a: Camera, b: Camera, eps = 0.5) => Math.abs(wrapYaw(a.yaw - b.yaw)) < eps && Math.abs(a.pitch - b.pitch) < eps;

/** The preset a camera sits on, if any. */
export function viewOf(c: Camera): PoseView | null {
  for (const [k, v] of Object.entries(VIEW_CAMERAS) as [PoseView, Camera][]) {
    // At pitch 90 the yaw only turns the picture: still "top" only for yaw 0.
    if (sameCamera(c, v)) return k;
  }
  return null;
}

/** Projection basis: screen right, screen up (both unit) and the direction toward the camera (depth axis). */
export interface Basis {
  right: V3;
  up: V3;
  toCam: V3;
}

const DEG = Math.PI / 180;
export function basisOf(c: Camera): Basis {
  const y = c.yaw * DEG;
  const p = c.pitch * DEG;
  const right: V3 = [Math.cos(y), 0, Math.sin(y)];
  const toCam: V3 = [-Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)];
  // up = toCam × right
  const up: V3 = [
    toCam[1] * right[2] - toCam[2] * right[1],
    toCam[2] * right[0] - toCam[0] * right[2],
    toCam[0] * right[1] - toCam[1] * right[0],
  ];
  return { right, up, toCam };
}

/** Screen point (x right, y UP) and depth (larger = nearer the camera). */
export function project(b: Basis, p: V3): [number, number, number] {
  return [
    p[0] * b.right[0] + p[1] * b.right[1] + p[2] * b.right[2],
    p[0] * b.up[0] + p[1] * b.up[1] + p[2] * b.up[2],
    p[0] * b.toCam[0] + p[1] * b.toCam[1] + p[2] * b.toCam[2],
  ];
}
