import type { Pose, Prop } from '../../../src/schema/pose';
import { figure, norm3, reject3, sub3, type Figure } from '../fk3d';
import { SIDES, sgn } from '../setups3d';

/* Zottman curl: up with the palms up, turn at the top, down with the palms down. */
interface S { elev: number; elbow: number; down?: boolean; pitch?: number; flex?: [number, number, number]; z?: number }
function build(s: S): Figure {
  const f = figure({ pelvis: [0, 92.4, s.z ?? 0], pitch: s.pitch ?? 1 }).spine({ flex: s.flex ?? [0, 1, 1] }).head({ flex: -3 });
  for (const side of SIDES) f.legTo(side, [sgn(side) * 11, 7, 0], { foot: 'flat' });
  f.arm('both', { elev: s.elev, plane: 82, elbow: s.elbow }).palm('both', s.down ? 'pronated' : 'supinated');
  return f;
}
const pose = (s: S, note: string): Pose => {
  const f = build(s);
  const props = SIDES.map((x) => ({ type: 'dumbbell', at: { mid: [`wrist${x}`, `hand${x}`] }, axis: norm3(reject3([1, 0, 0], norm3(sub3(f.j(`hand${x}`), f.j(`elbow${x}`))))) }) as Prop);
  return f.pose('side', { note, props, camera: { yaw: 58, pitch: 8 } });
};
const LOW: S = { elev: 6, elbow: 8 };
const TOP: S = { elev: 8, elbow: 128 };
export default (): Record<string, Pose> => ({
  start: pose(LOW, 'Bottom: arms straight, palms forward.'),
  end: pose(TOP, 'Top: dumbbells near the shoulders, palms facing you.'),
  'swinging-wrong': pose({ elev: 18, elbow: 122, pitch: -10, flex: [-8, -4, 0], z: 4 }, 'Leaning back to swing the dumbbells up.'),
  'swinging-right': pose(TOP, 'Torso still.'),
  'elbows-forward-wrong': pose({ elev: 48, elbow: 120 }, 'Elbows drifting far forward.'),
  'elbows-forward-right': pose(TOP, 'Elbows by the sides.'),
  'var-palms-down-start': pose({ ...TOP, down: true }, 'Top, palms turned down.'),
  'var-palms-down-end': pose({ ...LOW, down: true }, 'Bottom, palms facing back.'),
});
