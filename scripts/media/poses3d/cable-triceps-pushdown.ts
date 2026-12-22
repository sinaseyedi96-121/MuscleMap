import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { dist3, figure, type Figure, type PalmDir, type V3 } from '../fk3d';

/*
 * Cable triceps pushdown with a straight bar at a high pulley, standing close to the column and facing it, feet
 * hip-width, soft knees, slight forward lean from the hips with the chest up. Overhand grip, hands ~28 cm apart.
 * Elbows pinned at the sides; only the forearms move. Top: elbows ~95° (forearms about level). Bottom: arms straight.
 */
const ANKLE_R: V3 = [-11, 7, 0];
const ANKLE_L: V3 = [11, 7, 0];
const GRIP = 14;
const sides = ['R', 'L'] as const;
const sg = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);

function tower(pulley: V3, dir: 1 | -1): Prop[] {
  const back = pulley[2] + dir * 12;
  return [
    { type: 'stack', at: [pulley[0], 0, back], h: 60 },
    { type: 'frame', from: [pulley[0] - 18, 0, back], to: [pulley[0] - 18, 215, back], width: 5 },
    { type: 'frame', from: [pulley[0] + 18, 0, back], to: [pulley[0] + 18, 215, back], width: 5 },
    { type: 'frame', from: [pulley[0] - 18, 215, back], to: [pulley[0] + 18, 215, back], width: 5 },
    { type: 'frame', from: [pulley[0], pulley[1], back], to: pulley, width: 3 },
  ];
}
const PULLEY: V3 = [0, 205, 40];
const MACHINE = tower(PULLEY, 1);
const HANDS = { mid: ['wristR', 'handR', 'wristL', 'handL'] } as const;
const BAR: Prop[] = [
  { type: 'bar', at: { mid: [...HANDS.mid] }, length: 50 },
  { type: 'cable', from: { mid: [...HANDS.mid] }, to: PULLEY, handle: 'none' },
];
const ROPE: Prop[] = sides.map((s) => ({ type: 'cable', from: { mid: [`wrist${s}`, `hand${s}`] }, to: PULLEY, handle: 'rope' }) as Prop);

interface Opt {
  elev?: number;
  elbow: number;
  grip?: number;
  pitch?: number;
  flex?: [number, number, number];
  head?: number;
  protract?: number;
  pelvis?: V3;
  palm?: PalmDir;
}
export function lifter(o: Opt): Figure {
  const f = figure({ pelvis: o.pelvis ?? [0, 92, -1], pitch: o.pitch ?? 9 })
    .spine({ flex: o.flex ?? [0, 0, -1] })
    .head({ flex: o.head ?? -8 })
    .shoulder('both', { protract: o.protract ?? -6 })
    .legTo('R', ANKLE_R, { foot: 'flat' })
    .legTo('L', ANKLE_L, { foot: 'flat' })
    .arm('both', { elev: o.elev ?? 2, plane: 88, elbow: o.elbow });
  const grip = o.grip ?? GRIP;
  for (const s of sides) {
    const w = f.j(`wrist${s}`);
    const t: V3 = [sg(s) * grip, w[1], w[2]];
    // Straight arms: keep the hand inside reach (a little higher) when the grip is narrower than the shoulders.
    const sh = f.j(`shoulder${s}`);
    while (dist3(sh, t) > 58.6) t[1] += 0.2;
    f.armTo(s, t, { pole: [sg(s) * 0.1, -1, -0.5] });
  }
  f.palm('both', o.palm ?? 'pronated');
  return f;
}
export const pose = (f: Figure, view: Pose['view'], note: string, x: { marks?: Mark[]; handle?: Prop[]; camera?: { yaw: number; pitch: number } } = {}): Pose =>
  f.pose(view, { note, props: [...MACHINE, ...(x.handle ?? BAR)], marks: x.marks, camera: x.camera });

const startF = lifter({ elbow: 95 });
const endF = lifter({ elbow: 4 });
const start = pose(startF, 'side', 'Top: facing a high pulley, elbows pinned at the sides and bent about 90°, slight forward lean, chest up.');
const end = pose(endF, 'side', 'Bottom: arms straight, bar in front of the thighs, elbows still at the sides.');

const driftWrong = pose(lifter({ elev: 42, elbow: 118 }), 'side', 'Top: elbows moved forward and up, away from the body.');
const driftRight = pose(startF, 'side', 'Top: elbows pinned at the sides, forearms about level.');

const hunchWrong = pose(lifter({ pitch: 14, flex: [2, 8, 15], head: -6, protract: 12, elev: 8, elbow: 60, pelvis: [0, 91, -4] }), 'side', 'Torso bent far forward with the upper back rounded, leaning onto the bar.');
const hunchRight = pose(lifter({ elbow: 60 }), 'side', 'Chest up, back flat, slight forward lean from the hips.');

// Rope: palms facing each other, hands close at the top, rope ends spread beside the thighs at the bottom (seen from
// the front, a little to the side of the column).
const ROPE_CAM = { yaw: 32, pitch: 8 };
const varRopeStart = pose(lifter({ elbow: 95, grip: 8, palm: 'neutral' }), 'front', 'Top with a rope: elbows at the sides, hands close together, palms facing each other.', { handle: ROPE, camera: ROPE_CAM });
const varRopeEnd = pose(lifter({ elbow: 4, grip: 22, palm: 'neutral' }), 'front', 'Bottom with a rope: palms facing each other, rope ends spread apart beside the thighs.', { handle: ROPE, camera: ROPE_CAM });
// Reverse grip: palms up on the bar. Three-quarter view so the palms show.
const varReverseStart = pose(lifter({ elbow: 95, palm: 'supinated' }), 'three-quarter', 'Top with an underhand grip: palms up on a straight bar, elbows at the sides.');
const varReverseEnd = pose(lifter({ elbow: 4, palm: 'supinated' }), 'three-quarter', 'Bottom with an underhand grip: arms straight, palms facing forward, elbows at the sides.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'elbows-drifting-wrong': driftWrong,
  'elbows-drifting-right': driftRight,
  'hunched-over-wrong': hunchWrong,
  'hunched-over-right': hunchRight,
  'var-rope-start': varRopeStart,
  'var-rope-end': varRopeEnd,
  'var-reverse-grip-start': varReverseStart,
  'var-reverse-grip-end': varReverseEnd,
});
