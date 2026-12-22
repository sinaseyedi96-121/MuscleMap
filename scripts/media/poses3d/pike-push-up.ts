import type { Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure, type V3 } from '../fk3d';
import { SIDES, sgn, footDir, ankleFrom } from '../setups3d';

/* Pike push-up: hips high, head between and in front of the hands at the bottom. Wrists planted at z = 0. */
interface S { sh: [number, number]; pitch: number; feet?: [number, number]; head?: number; elbow?: V3; flex?: [number, number, number] }
function build(s: S): Figure {
  const f = figure({ pelvis: [0, 80, 0], pitch: s.pitch }).spine({ flex: s.flex ?? [0, -3, 4] }).head({ flex: s.head ?? 4 }).shoulder('both', { elevate: 8 });
  const sh = f.j('shoulderR');
  const p = f.j('pelvis');
  f.at('pelvis', [0, p[1] + s.sh[0] - sh[1], p[2] + s.sh[1] - sh[2]]);
  const [fy, fz] = s.feet ?? [0, -97];
  for (const side of SIDES) {
    const d = footDir(48, side, 2);
    f.legTo(side, ankleFrom([sgn(side) * 10, fy + 2, fz], d), { foot: d, pole: [0, 0, 1] });
    const e = s.elbow ?? [0.7, 0.3, -1];
    f.armTo(side, [sgn(side) * 25, 4.5, 0], { pole: [sgn(side) * e[0], e[1], e[2]], hand: [0, -0.2, 1] });
  }
  f.palm('both', 'down');
  return f;
}
const pose = (s: S, note: string, view: Pose['view'] = 'side', props?: Prop[]): Pose => build(s).pose(view, { note, props });
const START: S = { sh: [52, -24], pitch: 134 };
const END: S = { sh: [31, 0], pitch: 130, head: -4 };
const BOX: Prop[] = [{ type: 'box', at: [0, 0, -112], size: [56, 38, 36] }];
const UP: [number, number] = [38, -102];
export default (): Record<string, Pose> => ({
  start: pose(START, 'Start: hands and feet on the floor, hips high, arms straight.'),
  end: pose(END, 'Bottom: elbows bent, head lowered toward the floor in front of the hands, hips still high.'),
  'hips-dropping-wrong': pose({ sh: [24, 4], pitch: 98, feet: [0, -121], head: -14 }, 'Hips dropped: a normal push-up.'),
  'hips-dropping-right': pose(END, 'Hips stay high.'),
  'elbows-flaring-wrong': pose({ ...END, elbow: [1, 0.2, 0.15] }, 'Elbows pointing straight out.', 'front'),
  'elbows-flaring-right': pose(END, 'Elbows pointing back and out.', 'front'),
  'var-feet-raised-start': pose({ sh: [57, -14], pitch: 146, feet: UP }, 'Feet on a box, arms straight.', 'side', BOX),
  'var-feet-raised-end': pose({ sh: [33, 0], pitch: 144, feet: UP, head: -4 }, 'Feet on a box, head near the floor.', 'side', BOX),
});
