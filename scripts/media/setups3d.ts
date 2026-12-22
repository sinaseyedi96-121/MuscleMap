import type { Prop } from '../../src/schema/pose';
import type { Figure, V3 } from './fk3d';

/** Small helpers shared by several figures in poses3d/. */
export const SIDES = ['R', 'L'] as const;
export const sgn = (s: 'R' | 'L'): number => (s === 'R' ? -1 : 1);
export const tube = (from: V3, to: V3, width = 3): Prop => ({ type: 'frame', from, to, width });

/** A wall behind the figure, drawn as an outline so that the figure still shows from behind. */
export const wallAt = (z: number): Prop[] => [
  tube([-44, 0, z], [-44, 186, z]),
  tube([44, 0, z], [44, 186, z]),
  tube([-44, 186, z], [44, 186, z]),
  tube([-44, 1.5, z], [44, 1.5, z]),
];

/** Toe direction with the heel `deg` above flat (negative: heel below the toes' level). */
export const footDir = (deg: number, side: 'R' | 'L', out = 6): V3 => {
  const a = ((deg + 11.8) * Math.PI) / 180;
  const t = (out * Math.PI) / 180;
  return [sgn(side) * Math.sin(t) * Math.cos(a), -Math.sin(a), Math.cos(t) * Math.cos(a)];
};
/** Ankle position that keeps the toe tip on `toe` with that foot direction (foot length 19.5). */
export const ankleFrom = (toe: V3, dir: V3): V3 => [toe[0] - dir[0] * 19.5, toe[1] - dir[1] * 19.5, toe[2] - dir[2] * 19.5];

/** Hands on the hips, elbows out. */
export function handsOnHips(f: Figure): void {
  for (const s of SIDES) {
    const h = f.j(`hip${s}`);
    f.armTo(s, [h[0] + sgn(s) * 9, h[1] + 9, h[2] + 4], { pole: [sgn(s), 0, -0.5], hand: [-sgn(s) * 0.5, -0.5, 0.7] });
    f.palm(s, 'in');
  }
}
/** Arms straight forward at about shoulder height, palms down. */
export function armsForward(f: Figure, drop = 4): void {
  for (const s of SIDES) {
    const h = f.j(`shoulder${s}`);
    f.armTo(s, [h[0] * 0.9, h[1] - drop, h[2] + 56], { pole: [sgn(s) * 0.4, -1, 0] });
  }
  f.palm('both', 'down');
}
