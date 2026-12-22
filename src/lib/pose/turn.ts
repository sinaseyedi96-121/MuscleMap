/**
 * How the camera turns: easing between presets, the glide after a swipe, and the order of a double tap.
 * Yaw is kept unwrapped here (it may run past 180°), so a turn never jumps or goes back the long way round.
 */
import type { PoseView } from '../../schema/pose';
import { clampPitch, sameCamera, VIEW_CAMERAS, wrapYaw, type Camera } from './camera';

/** Eases a turn: starts and stops with no speed and no jerk. */
export const easeTurn = (t: number): number => t * t * t * (t * (6 * t - 15) + 10);

/** Longer turns take longer, so the figure always turns at a similar, calm pace. */
export function turnDuration(from: Camera, to: Camera): number {
  const angle = Math.hypot(wrapYaw(to.yaw - from.yaw), to.pitch - from.pitch);
  return Math.min(1000, 420 + angle * 3.2);
}

/** One step of following a target: covers the same share of the way per second at any frame rate. */
export function follow(at: Camera, goal: Camera, dtMs: number, tauMs: number): Camera {
  const k = 1 - Math.exp(-Math.max(0, dtMs) / tauMs);
  return { yaw: at.yaw + (goal.yaw - at.yaw) * k, pitch: at.pitch + (goal.pitch - at.pitch) * k };
}

/** Where a swipe comes to rest after letting go, from its speed in degrees per ms. */
export function flingGoal(at: Camera, vYaw: number, vPitch: number): Camera {
  const cap = (v: number, max: number) => Math.max(-max, Math.min(max, v));
  return { yaw: at.yaw + cap(vYaw * 260, 150), pitch: clampPitch(at.pitch + cap(vPitch * 160, 40)) };
}

/** A double tap walks once around the figure, always turning the same way. */
export const TURN_ORDER: readonly PoseView[] = ['front', 'three-quarter', 'side', 'back'];

/** The next view for a double tap: the one after this preset, or the next one round from a free angle. */
export function nextView(c: Camera): PoseView {
  const at = TURN_ORDER.findIndex((v) => sameCamera(c, VIEW_CAMERAS[v]));
  if (at >= 0) return TURN_ORDER[(at + 1) % TURN_ORDER.length];
  const yaw = (wrapYaw(c.yaw) + 360) % 360;
  return TURN_ORDER.find((v) => VIEW_CAMERAS[v].yaw > yaw + 5) ?? 'front';
}
