import type { Pose } from '../../../src/schema/pose';
import { figure, type Figure } from '../fk3d';

/* Superman: face down, head toward +z; chest, arms and legs lift a little and hold. */
interface S { flex: [number, number, number]; leg: number; arms?: number; head?: number; knee?: number; sides?: boolean }
function build(s: S): Figure {
  const f = figure({ pelvis: [0, 11.5, 0], pitch: 90 })
    .spine({ flex: s.flex })
    .head({ flex: s.head ?? -6 })
    .leg('both', { flex: -s.leg, abd: 5, knee: s.knee ?? 0, ankle: 55, toeOut: 0 });
  if (s.sides) f.arm('both', { elev: 16 + s.leg * 0.6, plane: -60, elbow: 4 }).palm('both', 'down');
  else f.arm('both', { elev: s.arms ?? 172, plane: 78, elbow: 4 }).palm('both', 'down');
  return f;
}
const pose = (s: S, note: string): Pose => build(s).pose('side', { note });
const START: S = { flex: [0, -3, 5], leg: 0, arms: 172 };
const END: S = { flex: [-9, -12, -8], leg: 12, arms: 174 };
export default (): Record<string, Pose> => ({
  start: pose(START, 'Start: lying face down, arms reaching forward, forehead near the floor.'),
  end: pose(END, 'Top: chest, arms and legs lifted a little, eyes on the floor.'),
  'neck-craning-wrong': pose({ ...END, head: -52 }, 'Head tipped far back.'),
  'neck-craning-right': pose(END, 'Neck long, eyes on the floor.'),
  'bending-knees-wrong': pose({ ...END, leg: 2, knee: 62 }, 'Knees bending instead of the hips extending.'),
  'bending-knees-right': pose(END, 'Legs long, thighs lifting.'),
  'var-arms-back-start': pose({ ...START, sides: true }, 'Arms by the sides, start.'),
  'var-arms-back-end': pose({ ...END, sides: true }, 'Arms by the sides, chest and legs lifted.'),
});
