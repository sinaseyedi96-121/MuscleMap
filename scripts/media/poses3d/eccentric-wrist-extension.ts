import type { Pose, Prop } from '../../../src/schema/pose';
import { lifter, BENCH } from './reverse-wrist-curl';
import type { Figure, V3 } from '../fk3d';

/* One-arm slow lowering: the free (left) hand helps the right hand up, the right hand lowers the dumbbell alone. */
const CAM = { yaw: 70, pitch: 20 };
function build(up: number, help: boolean, lift?: V3): Figure {
  const f = lifter(up, lift);
  const h = f.j('handR');
  if (help) f.armTo('L', [h[0] + 11, h[1] + 7, h[2] + 1], { pole: [1, -0.6, -0.3], hand: [-1, -0.35, 0] });
  else f.armTo('L', [15, 63, 26], { pole: [1, 0, -0.6], hand: [0, -0.1, 1] });
  f.palm('L', 'down');
  return f;
}
const DB: Prop = { type: 'dumbbell', at: { mid: ['wristR', 'handR'] }, axis: [1, 0, 0] };
const pose = (f: Figure, note: string): Pose => f.pose('side', { note, props: [...BENCH, DB], camera: CAM });
export default (): Record<string, Pose> => ({
  start: pose(build(42, true), 'Top: right forearm on the thigh, palm down, the left hand helps lift the dumbbell.'),
  end: pose(build(-45, false), 'Bottom: the right hand has lowered the dumbbell slowly on its own.'),
  'stopping-early-wrong': pose(build(-5, false), 'Lowering stops with the hand level.'),
  'stopping-early-right': pose(build(-45, false), 'Hand lowered as far as is comfortable.'),
  'forearm-lifting-wrong': pose(build(20, false, [0, 15, -5]), 'Forearm lifted off the thigh.'),
  'forearm-lifting-right': pose(build(20, false), 'Forearm resting on the thigh, only the hand moves.'),
  'var-hold-end': pose(build(4, false), 'Hold: hand level with the forearm.'),
});
