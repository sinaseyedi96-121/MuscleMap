import type { Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, madd3, mul3, type Figure, type V3 } from '../fk3d';

/*
 * Russian twist: sitting on the floor, facing +z, knees bent, trunk leaning back about 40° from vertical with a long
 * spine, a dumbbell held by its two ends in front of the chest. Start: facing forward. End: rib cage and shoulders
 * turned about 45° to the right (toward the default camera); the dumbbell travels with the chest. Hips and knees stay where they are.
 */
const sides = ['R', 'L'] as const;
const sg = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);

interface Opt {
  /** Total turn of the chest to the left. */
  twist?: number;
  lean?: number;
  flex?: [number, number, number];
  head?: number;
  feetUp?: boolean;
  /** Swings only the arms (degrees to the left) while the chest stays put. */
  armSwing?: number;
}
function sitter(o: Opt): Figure {
  const t = o.twist ?? 0;
  const f = figure({ pelvis: [0, 11, 0], pitch: -(o.lean ?? 40) })
    .spine({ flex: o.flex ?? [3, 3, 3], twist: [t * 0.15, t * 0.45, t * 0.4] })
    .head({ flex: o.head ?? 16, turn: -t * 0.25 })
    .shoulder('both', { protract: 6 });
  for (const s of sides) {
    if (o.feetUp) f.legTo(s, [sg(s) * 8, 31, 57], { foot: [sg(s) * 0.05, 0.25, 0.97], pole: [sg(s) * 0.15, 1, 0.2] });
    else f.legTo(s, [sg(s) * 11, 7, 54], { foot: 'flat', toeOut: 5, pole: [sg(s) * 0.15, 1, 0.3] });
  }
  // Dumbbell in front of the lower chest, handle across the body; one hand on each end.
  const c = f.frame('chest');
  const a = ((o.armSwing ?? 0) * Math.PI) / 180;
  const out: V3 = add3(mul3(c.z, Math.cos(a)), mul3(c.x, Math.sin(a)));
  const across: V3 = add3(mul3(c.x, Math.cos(a)), mul3(c.z, -Math.sin(a)));
  const centre = madd3(madd3(c.o, c.y, -26), out, 30);
  for (const s of sides) {
    const w = madd3(madd3(centre, across, sg(s) * 11), out, -7);
    f.armTo(s, w, { pole: add3(mul3(across, sg(s)), mul3(c.y, -1.1)), hand: out });
    f.palm(s, mul3(across, -sg(s)));
  }
  return f;
}
const weight = (f: Figure): Prop[] => {
  const r = f.j('handR');
  const l = f.j('handL');
  return [{ type: 'dumbbell', at: { mid: ['wristR', 'handR', 'wristL', 'handL'] }, axis: [l[0] - r[0], l[1] - r[1], l[2] - r[2]] }];
};
const pose = (f: Figure, view: Pose['view'], note: string, camera?: { yaw: number; pitch: number }): Pose => f.pose(view, { note, props: weight(f), camera });

const TURN = -48;
const startF = sitter({});
const endF = sitter({ twist: TURN });
const start = pose(startF, 'three-quarter', 'Start: sitting tall on the floor, leaning back about 40°, feet flat, weight in front of the chest.');
const end = pose(endF, 'three-quarter', 'End: rib cage and shoulders turned to the right, the weight moving with the chest, hips and knees still.');

const slumpWrong = pose(sitter({ lean: 62, flex: [26, 24, 14], head: 10 }), 'side', 'Lower and upper back rounded into a C, chest collapsed, head forward.');
const slumpRight = pose(startF, 'side', 'Long spine, chest lifted, leaning back from the hips.');

const ARM_CAM = { yaw: 0, pitch: 62 };
const armsWrong = pose(sitter({ armSwing: -58 }), 'front', 'Only the arms swing the weight across; chest and shoulders still face forward.', ARM_CAM);
const armsRight = pose(endF, 'front', 'Chest and shoulders turn with the weight.', ARM_CAM);

export default (): Record<string, Pose> => ({
  start,
  end,
  'rounding-the-back-wrong': slumpWrong,
  'rounding-the-back-right': slumpRight,
  'swinging-the-arms-wrong': armsWrong,
  'swinging-the-arms-right': armsRight,
  'var-feet-up-start': pose(sitter({ feetUp: true }), 'three-quarter', 'Feet up, start: shins about level, balancing on the seat, weight in front of the chest.'),
  'var-feet-up-end': pose(sitter({ feetUp: true, twist: TURN }), 'three-quarter', 'Feet up, end: chest turned to the right, legs held still in the air.'),
});
