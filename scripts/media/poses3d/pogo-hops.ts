import type { Pose } from '../../../src/schema/pose';
import { figure, type Figure } from '../fk3d';
import { SIDES, sgn, footDir, ankleFrom } from '../setups3d';

/* Pogo hops: small, quick hops from the ankles with almost straight knees. */
interface S { up: number; heel: number; knee: number; one?: boolean; pitch?: number; elbow?: number }
function build(s: S): Figure {
  const d0 = footDir(s.heel, 'R');
  const a = ankleFrom([-9, s.up + 2.5, 13], d0);
  const b = (s.knee * Math.PI) / 180;
  const shin = b * 0.55 + 0.03;
  const f = figure({ pelvis: [0, a[1] + 42.8 * Math.cos(shin) + 43.8 * Math.cos(b - shin), a[2] + 43 * Math.sin(shin) - 44 * Math.sin(b - shin)], pitch: s.pitch ?? 2 });
  for (const side of SIDES) {
    if (side === 'L' && s.one) { f.leg('L', { flex: 14, knee: 75, abd: 2, ankle: 15 }); continue; }
    const d = footDir(s.heel, side);
    f.legTo(side, ankleFrom([sgn(side) * 9, s.up + 2.5, 13], d), { foot: d, pole: [sgn(side) * 0.05, 0, 1] });
  }
  f.arm('both', { elev: 14, plane: 30, elbow: s.elbow ?? 70 }).palm('both', 'in');
  return f;
}
const pose = (s: S, note: string): Pose => build(s).pose('side', { note });
const LAND: S = { up: 0, heel: 8, knee: 16 };
const AIR: S = { up: 13, heel: 38, knee: 6, elbow: 82 };
export default (): Record<string, Pose> => ({
  start: pose(LAND, 'Contact: on the balls of the feet, knees almost straight, heels just off the floor.'),
  end: pose(AIR, 'In the air: ankles extended, body tall.'),
  'deep-knees-wrong': pose({ up: 0, heel: 14, knee: 72, pitch: 22 }, 'Landing with a deep knee bend.'),
  'deep-knees-right': pose(LAND, 'Landing with almost straight knees.'),
  'heels-landing-wrong': pose({ up: 0, heel: -9, knee: 10, pitch: -3 }, 'Landing on the heels, toes in the air.'),
  'heels-landing-right': pose(LAND, 'Landing on the balls of the feet.'),
  'var-one-leg-start': pose({ ...LAND, one: true }, 'One leg, contact.'),
  'var-one-leg-end': pose({ ...AIR, up: 9, one: true }, 'One leg, in the air.'),
});
