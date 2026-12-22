import type { Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure } from '../fk3d';
import { SIDES, sgn, tube, footDir, ankleFrom } from '../setups3d';

/* Heel drop on the edge of a 16 cm step: up on both feet, down slowly on the right. One hand on a rail for balance. */
const STEP = 16;
interface S { heel: number; knee?: number; both?: boolean; pitch?: number; back?: number; spine?: [number, number, number] }
function build(s: S): Figure {
  const dir = footDir(s.heel, 'R');
  const a = ankleFrom([-9, STEP + 2.5, 17], dir);
  const bend = ((s.knee ?? 4) * Math.PI) / 180;
  const shin = bend * 0.55 + 0.05;
  const hip: [number, number] = [a[1] + 43 * Math.cos(shin) + 44 * Math.cos(bend - shin), a[2] + 43 * Math.sin(shin) - 44 * Math.sin(bend - shin) - (s.back ?? 0)];
  const f = figure({ pelvis: [0, Math.min(hip[0], a[1] + Math.sqrt(86.6 ** 2 - (hip[1] - a[2]) ** 2)), hip[1]], pitch: s.pitch ?? 2 }).spine({ flex: s.spine ?? [0, 0, 0] });
  for (const side of SIDES) {
    if (side === 'L' && !s.both) { f.leg('L', { flex: 8, knee: 62, abd: 2, ankle: 20 }); continue; }
    const d = footDir(s.heel, side);
    f.legTo(side, ankleFrom([sgn(side) * 9, STEP + 2.5, 17], d), { foot: d, pole: [sgn(side) * 0.05, 0, 1] });
  }
  f.armTo('R', [-20, 121, 34], { pole: [-0.5, -1, -0.2], hand: [0, -0.1, 1] });
  f.arm('L', { elev: 10, plane: 10, elbow: 8 }).palm('R', 'down').palm('L', 'in');
  return f;
}
const PROPS: Prop[] = [
  { type: 'box', at: [0, 0, 24], size: [60, STEP, 34] },
  tube([-30, STEP, 40], [-30, 118, 40], 4), tube([30, STEP, 40], [30, 118, 40], 4), tube([-30, 118, 40], [30, 118, 40], 4),
];
const pose = (s: S, note: string): Pose => build(s).pose('side', { note, props: PROPS });
const TOP: S = { heel: 34, both: true };
const LOW: S = { heel: -20 };
export default (): Record<string, Pose> => ({
  start: pose(TOP, 'Top: up on the balls of both feet on the edge of a step.'),
  end: pose(LOW, 'Bottom: right heel lowered well below the step, left foot lifted.'),
  'short-range-wrong': pose({ heel: 4 }, 'Lowering stops with the heel level with the step.'),
  'short-range-right': pose(LOW, 'Heel lowered clearly below the step.'),
  'hips-back-wrong': pose({ heel: -14, pitch: 30, back: 16, spine: [6, 6, 4] }, 'Hips pushed back and chest leaning onto the rail.'),
  'hips-back-right': pose(LOW, 'Body tall over the working foot.'),
  'var-knee-bent-start': pose({ ...TOP, knee: 38 }, 'Knees bent, up on both feet.'),
  'var-knee-bent-end': pose({ ...LOW, knee: 38 }, 'Knee bent, right heel below the step.'),
  'var-hold-end': pose({ heel: 16 }, 'Holding still on the right leg, heel a little above the step.'),
});
