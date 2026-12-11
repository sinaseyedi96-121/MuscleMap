/** Small 3D vector helpers (plain tuples, no allocation-heavy classes: the renderer runs at 30 fps). */
export type V3 = [number, number, number];

export const v3 = (x: number, y: number, z: number): V3 => [x, y, z];
export const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul3 = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot3 = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross3 = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len3 = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const dist3 = (a: V3, b: V3): number => len3(sub3(a, b));
export const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mid3 = (a: V3, b: V3): V3 => lerp3(a, b, 0.5);
/** a + b * s */
export const madd3 = (a: V3, b: V3, s: number): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];

export function norm3(a: V3): V3 {
  const l = len3(a);
  return l < 1e-9 ? [0, 0, 0] : [a[0] / l, a[1] / l, a[2] / l];
}

/** Component of `a` perpendicular to the unit vector `n`. */
export const reject3 = (a: V3, n: V3): V3 => madd3(a, n, -dot3(a, n));

/** Any unit vector perpendicular to the unit vector `n` (stable choice). */
export function anyPerp3(n: V3): V3 {
  const ref: V3 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  return norm3(cross3(n, ref));
}

/** Rotates `v` about the unit axis `k` by `angle` radians (Rodrigues). */
export function rotate3(v: V3, k: V3, angle: number): V3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const kv = cross3(k, v);
  const kd = dot3(k, v) * (1 - c);
  return [v[0] * c + kv[0] * s + k[0] * kd, v[1] * c + kv[1] * s + k[1] * kd, v[2] * c + kv[2] * s + k[2] * kd];
}

/**
 * Spherical interpolation between two unit vectors. Near-opposite directions have no unique shortest path:
 * they turn about `fallbackAxis` (or any perpendicular), which is why a bone turning more than ~150° needs a mid keyframe.
 */
export function slerp3(a: V3, b: V3, t: number, fallbackAxis?: V3): V3 {
  const d = Math.max(-1, Math.min(1, dot3(a, b)));
  const angle = Math.acos(d);
  if (angle < 1e-6) return lerp3(a, b, t);
  let axis = cross3(a, b);
  if (len3(axis) < 1e-6) axis = fallbackAxis && len3(reject3(fallbackAxis, a)) > 1e-6 ? norm3(reject3(fallbackAxis, a)) : anyPerp3(a);
  else axis = norm3(axis);
  return rotate3(a, axis, angle * t);
}
