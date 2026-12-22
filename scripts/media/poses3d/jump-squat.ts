import type { Pose } from '../../../src/schema/pose';
import { figure, type Figure } from '../fk3d';
import { SIDES, sgn, footDir, ankleFrom, handsOnHips } from '../setups3d';

/* Jump squat: half squat, then a jump with the whole body extended. */
interface S { hip: [number, number]; pitch: number; air?: number; hands?: boolean; arms?: 'back' | 'up'; cave?: boolean }
function build(s: S): Figure {
  const f = figure({ pelvis: [0, s.hip[0], s.hip[1]], pitch: s.pitch }).head({ flex: -s.pitch * 0.4 });
  for (const side of SIDES) {
    if (s.air !== undefined) {
      const d = footDir(50, side, 8);
      f.legTo(side, ankleFrom([sgn(side) * 13, s.air + 2, 11], d), { foot: d, pole: [sgn(side) * 0.1, 0, 1] });
    } else f.legTo(side, [sgn(side) * 15, 7, 0], { foot: 'flat', toeOut: 12, pole: s.cave ? [-sgn(side) * 0.12, 0, 1] : [sgn(side) * 0.2, 0, 1] });
  }
  if (s.hands) handsOnHips(f);
  else f.arm('both', s.arms === 'up' ? { elev: 150, plane: 82, elbow: 10 } : { elev: 38, plane: -80, elbow: 12 }).palm('both', 'in');
  return f;
}
const pose = (s: S, note: string, view: Pose['view'] = 'side'): Pose => build(s).pose(view, { note });
const LOW: S = { hip: [62, -21], pitch: 34 };
const AIR: S = { hip: [125, 1], pitch: 2, air: 20, arms: 'up' };
export default (): Record<string, Pose> => ({
  start: pose(LOW, 'Bottom: half squat, arms swung back, whole foot on the floor.'),
  end: pose(AIR, 'In the air: hips, knees and ankles straight, arms up.'),
  'knees-caving-wrong': pose({ ...LOW, cave: true }, 'Landing with the knees falling inward.', 'front'),
  'knees-caving-right': pose(LOW, 'Landing with the knees over the toes.', 'front'),
  'stiff-landing-wrong': pose({ hip: [93, -1], pitch: 3 }, 'Landing with almost straight legs.'),
  'stiff-landing-right': pose(LOW, 'Landing by bending the hips and knees.'),
  'var-hands-on-hips-start': pose({ ...LOW, hands: true }, 'Hands on the hips, bottom.'),
  'var-hands-on-hips-end': pose({ ...AIR, hip: [119, 1], air: 14, hands: true }, 'Hands on the hips, in the air.'),
});
