import type { Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure } from '../fk3d';

/*
 * Lying triceps extension ("skull crusher") with a barbell. Lying face up on a flat bench (pad top y = 44), head
 * toward −z, feet flat on the floor. Hands about shoulder width, palms toward the feet. Upper arms tilted ~10° back
 * toward the head from vertical and kept still; elbows point up. Top: arms straight, bar above the forehead.
 * Bottom: elbows bent ~105°, bar a few centimetres above the forehead.
 */
const BENCH: Prop[] = [
  { type: 'frame', from: [0, 36, -82], to: [0, 0, -82], width: 3 },
  { type: 'frame', from: [0, 36, 0], to: [0, 0, 0], width: 3 },
  { type: 'pad', from: [0, 40, -95], to: [0, 40, 12], thickness: 8, width: 28 },
];
const BAR: Prop = { type: 'barbell', at: { mid: ['wristR', 'handR', 'wristL', 'handL'] }, plates: 'small', length: 150 };
const sides = ['R', 'L'] as const;
const sg = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);

function lifter(o: { elev: number; elbow: number; bridge?: boolean; flare?: boolean }): Figure {
  const f = figure({ pelvis: [0, 57, 0], pitch: -90 });
  if (o.bridge) f.spine({ flex: [10, -45.4, 11.9] }).head({ flex: 25 });
  else f.spine({ flex: [10.8, -18.6, -0.2] }).head({ flex: 10 });
  f.shoulder('both', { protract: -4 });
  if (o.bridge) f.at('neck', [0, 54.5, -53.6]);
  for (const s of sides) f.legTo(s, [sg(s) * 22, 7, 38], { foot: 'flat', toeOut: 15, pole: [sg(s) * 0.3, 1, 0.4] });
  f.arm('both', { elev: o.elev, plane: 90, elbow: o.elbow });
  if (o.flare) {
    // Same bar position, elbows pushed out to the sides.
    for (const s of sides) f.armTo(s, f.j(`wrist${s}`), { pole: [sg(s), 0.35, 0.1] });
  }
  // Overhand grip: palms toward the feet.
  f.palm('both', 'pronated');
  return f;
}
// Side figures: a little from the head end and above, so the near plate does not hide the hands.
const SIDE_CAM = { yaw: 108, pitch: 14 };
const pose = (f: Figure, view: Pose['view'], note: string): Pose =>
  f.pose(view, { note, props: [...BENCH, BAR], ...(view === 'side' ? { camera: SIDE_CAM } : {}) });

const TOP = { elev: 90, elbow: 4 };
const BOTTOM = { elev: 90, elbow: 108 };
const startF = lifter(TOP);
const endF = lifter(BOTTOM);
const start = pose(startF, 'side', 'Top: lying on a flat bench, arms straight, upper arms tilted slightly back so the bar is over the forehead.');
const end = pose(endF, 'side', 'Bottom: upper arms unchanged, elbows bent, bar lowered to a few centimetres above the forehead.');

const flareWrong = pose(lifter({ ...BOTTOM, flare: true }), 'top', 'Seen from above, bottom: elbows flared wide apart, out to the sides.');
const flareRight = pose(endF, 'top', 'Seen from above, bottom: elbows about shoulder-width apart, pointing up.');

const MID = { elev: 90, elbow: 60 };
const archWrong = pose(lifter({ ...MID, bridge: true }), 'side', 'Hips lifted and the lower back arched off the bench.');
const archRight = pose(lifter(MID), 'side', 'Hips and back on the bench, feet flat on the floor.');

const varBehindStart = pose(lifter({ elev: 115, elbow: 4 }), 'side', 'Top, bar behind the head: arms straight, tilted about 35° back from vertical, bar above the top of the head.');
const varBehindEnd = pose(lifter({ elev: 115, elbow: 100 }), 'side', 'Bottom, bar behind the head: upper arms tilted about 35° back from vertical, bar lowered behind the top of the head.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'elbows-flaring-wrong': flareWrong,
  'elbows-flaring-right': flareRight,
  'back-arching-wrong': archWrong,
  'back-arching-right': archRight,
  'var-behind-head-start': varBehindStart,
  'var-behind-head-end': varBehindEnd,
});
