import type { Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure, type V3 } from '../fk3d';
import { SIDES, sgn, tube, footDir, ankleFrom, armsForward } from '../setups3d';

/* Single-leg squat on a decline board (about 25 degrees, heels high). The foot stands on the sloped top of the board. */
const SLOPE = 25;
const TOE: V3 = [-9, 9, 16];
interface S { hip: [number, number]; pitch: number; spine?: [number, number, number]; free?: [number, number]; two?: boolean; cave?: boolean; x?: number }
function build(s: S): Figure {
  const f = figure({ pelvis: [s.x ?? (s.two ? 0 : -2), s.hip[0], s.hip[1]], pitch: s.pitch }).spine({ flex: s.spine ?? [0, 1, 0] }).head({ flex: -s.pitch * 0.4 });
  for (const side of SIDES) {
    if (side === 'L' && !s.two) { f.leg('L', { flex: s.free![0], knee: s.free![1], abd: 4, ankle: 5 }); continue; }
    const dir = footDir(SLOPE, side, 5);
    f.legTo(side, ankleFrom([sgn(side) * 9, TOE[1], TOE[2]], dir), { foot: dir, pole: s.cave ? [0.32, 0, 1] : [sgn(side) * 0.05, 0.1, 1] });
  }
  armsForward(f, 8);
  return f;
}
const BOARD: Prop[] = [
  { type: 'pad', from: [0, 18, -13], to: [0, 2.2, 21], thickness: 3, width: 44 },
  tube([-20, 1.5, -13], [-20, 16, -13]), tube([20, 1.5, -13], [20, 16, -13]),
  tube([-20, 1.5, -13], [-20, 1.5, 20]), tube([20, 1.5, -13], [20, 1.5, 20]),
];
const pose = (s: S, note: string, view: Pose['view'] = 'side'): Pose => build(s).pose(view, { note, props: BOARD });
const START: S = { hip: [102, 1], pitch: 2, free: [28, 40] };
const END: S = { hip: [69, -15], pitch: 14, free: [84, 22] };
export default (): Record<string, Pose> => ({
  start: pose(START, 'Start: standing on the right leg on a board that slopes down toward the toes.'),
  end: pose(END, 'Bottom: right knee well bent, torso fairly upright, left leg held in front.'),
  'knee-caving-wrong': pose({ ...END, cave: true, x: 3 }, 'Right knee falling inward.', 'front'),
  'knee-caving-right': pose(END, 'Right knee in line with the toes.', 'front'),
  'folding-forward-wrong': pose({ hip: [70, -26], pitch: 50, spine: [10, 10, 6], free: [112, 30] }, 'Hips pushed back and chest folded forward.'),
  'folding-forward-right': pose(END, 'Torso upright, knee traveling forward.'),
  'var-two-legs-start': pose({ ...START, two: true }, 'Both feet on the board, standing.'),
  'var-two-legs-end': pose({ ...END, two: true, hip: [62, -19] }, 'Both feet on the board, bottom.'),
});
