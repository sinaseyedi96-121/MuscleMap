import type { Pose } from '../../../src/schema/pose';
import { figure, type Figure } from '../fk3d';
import { SIDES, sgn, wallAt } from '../setups3d';

/* Wall sit: back flat on a wall (z = -13), feet `out` cm in front of the hips, thighs level in the hold. */
interface S { hip: number; out?: number; pitch?: number; spine?: [number, number, number]; hands?: 'thighs'; lift?: boolean; heel?: number }
function build(s: S): Figure {
  const f = figure({ pelvis: [0, s.hip, 0], pitch: s.pitch ?? 0 }).spine({ flex: s.spine ?? [0, 0, 0] }).head({ flex: 0 });
  for (const side of SIDES) {
    if (side === 'L' && s.lift) f.leg('L', { flex: 88, knee: 12, abd: 2, ankle: 0 });
    else f.legTo(side, [sgn(side) * 11, 7 + (s.heel ?? 0), s.out ?? 45], { foot: s.heel ? [sgn(side) * 0.1, -0.55, 0.8] : 'flat', pole: [sgn(side) * 0.1, 0.3, 1] });
  }
  if (s.hands) {
    for (const side of SIDES) {
      const k = f.j(`knee${side}`);
      f.armTo(side, [k[0], k[1] + 10, k[2] - 10], { pole: [sgn(side), 0.2, -0.3], hand: [0, -0.1, 1] });
    }
    f.palm('both', 'down');
  } else f.arm('both', { elev: 14, plane: 10, elbow: 6 }).palm('both', 'in');
  return f;
}
const pose = (s: S, note: string): Pose => build(s).pose('side', { note, props: wallAt(-14.5) });
const START: S = { hip: 80 };
const HOLD: S = { hip: 51 };
export default (): Record<string, Pose> => ({
  start: pose(START, 'Start: back on the wall, feet about two foot lengths in front of it.'),
  end: pose(HOLD, 'Hold: thighs level, knees bent about 90 degrees, back flat on the wall.'),
  'hands-on-thighs-wrong': pose({ ...HOLD, hands: 'thighs', pitch: 6, spine: [6, 6, 6] }, 'Hands pushing on the thighs.'),
  'hands-on-thighs-right': pose(HOLD, 'Arms hanging, legs do the work.'),
  'feet-too-close-wrong': pose({ hip: 51, out: 26, heel: 5 }, 'Feet too close to the wall: heels lift and the knees travel past the toes.'),
  'feet-too-close-right': pose(HOLD, 'Feet under the knees, soles flat.'),
  'var-high-end': pose({ hip: 65 }, 'Higher hold: knees bent about 60 degrees.'),
  'var-one-leg-start': pose(HOLD, 'Two-leg hold before lifting one foot.'),
  'var-one-leg-end': pose({ ...HOLD, lift: true }, 'Left leg lifted straight, right leg holding.'),
});
