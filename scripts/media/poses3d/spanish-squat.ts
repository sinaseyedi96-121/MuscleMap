import type { Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure } from '../fk3d';
import { SIDES, sgn, tube, armsForward } from '../setups3d';

/* Spanish squat: a strap from a post in front loops behind both knees, so the shins stay upright and the hips sit back. */
interface S { hip: [number, number]; pitch: number; spine?: [number, number, number]; head?: number; weight?: boolean }
function build(s: S): Figure {
  const f = figure({ pelvis: [0, s.hip[0], s.hip[1]], pitch: s.pitch }).spine({ flex: s.spine ?? [0, 0, 0] }).head({ flex: s.head ?? 0 });
  for (const side of SIDES) f.legTo(side, [sgn(side) * 14, 7, 0], { foot: 'flat', toeOut: 10, pole: [sgn(side) * 0.15, 0.2, 1] });
  if (s.weight) {
    const n = f.frame('chest').o;
    for (const side of SIDES) f.armTo(side, [sgn(side) * 7, n[1] - 15, n[2] + 17], { pole: [sgn(side) * 0.4, -1, 0], hand: [-sgn(side) * 0.4, 0.85, 0.2] });
    f.palm('both', 'in');
  } else armsForward(f);
  return f;
}
function props(f: Figure, s: S): Prop[] {
  const p: Prop[] = [tube([0, 0, 88], [0, 95, 88], 6), tube([-22, 1.5, 88], [22, 1.5, 88], 4)];
  for (const side of SIDES) {
    const k = f.j(`knee${side}`);
    p.push(tube([k[0] + sgn(side) * 5, k[1] - 5, k[2] - 6], [0, 46, 85], 2.4));
  }
  const [r, l] = [f.j('kneeR'), f.j('kneeL')];
  p.push(tube([r[0] - 5, r[1] - 5, r[2] - 6.5], [l[0] + 5, l[1] - 5, l[2] - 6.5], 2.4));
  if (s.weight) {
    const n = f.frame('chest').o;
    p.push({ type: 'dumbbell', at: [0, n[1] - 17, n[2] + 18], axis: [0, 1, 0] });
  }
  return p;
}
const pose = (s: S, note: string): Pose => { const f = build(s); return f.pose('side', { note, props: props(f, s) }); };
const START: S = { hip: [92, -3], pitch: 1 };
const HOLD: S = { hip: [54, -41], pitch: 6, spine: [0, 2, 0] };
export default (): Record<string, Pose> => ({
  start: pose(START, 'Start: standing tall, strap behind both knees pulled tight.'),
  end: pose(HOLD, 'Hold: hips back, shins upright, chest tall, strap holding the knees.'),
  'leaning-forward-wrong': pose({ hip: [54, -41], pitch: 42, spine: [10, 12, 8], head: -6 }, 'Chest folded toward the thighs.'),
  'leaning-forward-right': pose(HOLD, 'Chest tall over the hips.'),
  'knees-forward-wrong': pose({ hip: [56, -17], pitch: 20 }, 'Knees traveling forward, strap doing nothing.'),
  'knees-forward-right': pose(HOLD, 'Shins upright, hips back against the strap.'),
  'var-weighted-start': pose({ ...START, weight: true }, 'With a dumbbell at the chest, standing.'),
  'var-weighted-end': pose({ ...HOLD, weight: true }, 'With a dumbbell at the chest, hold.'),
});
