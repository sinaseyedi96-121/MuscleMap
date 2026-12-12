import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { cross3, madd3, norm3, sub3, type Figure, type V3 } from '../fk3d';
import { sgnOf } from './dumbbell-bench-press';
import { chestDir, chestPt, inclineBench, inclineLifter } from './dumbbell-fly';

/*
 * Incline barbell bench press. Back pad at 35° (low incline 30°, steep 50°), hips on the seat, feet flat.
 * Grip about 1.5× shoulder width (wrists 43 cm from the middle). Top: arms vertical over the shoulders.
 * Bottom: bar on the upper chest just below the collarbones, forearms about vertical, upper arms about 50° from
 * the torso. Wrist targets for the bottom are given in the chest frame (x left, y toward the head, z out of the chest).
 */
const ANGLE = 35;
const GRIP = 43;
type ArmFn = (f: Figure) => void;

/** Wrists from a function of (figure, side sign), elbows toward `pole` (world; x + = outward), hands along `hand` (world). */
function arms(at: (f: Figure, sgn: number) => V3, pole: V3, hand: V3 = [0, 1, 0]): ArmFn {
  return (f) => {
    for (const s of ['R', 'L'] as const) {
      const sgn = sgnOf(s);
      f.armTo(s, at(f, sgn), { pole: [sgn * pole[0], pole[1], pole[2]], hand });
    }
  };
}
const topAt = (grip = GRIP) =>
  arms((f, sgn) => {
    const sh = f.j(sgn < 0 ? 'shoulderR' : 'shoulderL');
    const dx = Math.abs(sgn * grip - sh[0]);
    return [sgn * grip, sh[1] + Math.sqrt(58.4 ** 2 - dx * dx), sh[2] + 2];
  }, [1, 0, 0.3]);
const TOP = topAt();
const bottom = (x = GRIP, y = -13, pole: V3 = [1, -1, 0.6], hand: V3 = [0, 1, 0]) => arms((f, sgn) => chestPt(f, [sgn * x, y, 12]), pole, hand);
const MIDWAY = arms((f, sgn) => {
  const sh = f.j(sgn < 0 ? 'shoulderR' : 'shoulderL');
  return [sgn * GRIP, sh[1] + 36, sh[2] + 6];
}, [1, -0.6, 0.4]);

const BAR: Prop = { type: 'barbell', at: { mid: ['wristR', 'handR', 'wristL', 'handL'] }, plates: 'medium' };
const make = (f: Figure, angle: number, view: Pose['view'], note: string, x: { marks?: Mark[]; camera?: { yaw: number; pitch: number } } = {}): Pose => {
  // Overhand grip on a bar along x: palm = bar axis × hand (away from the face, turning up as the wrist bends back).
  for (const s of ['R', 'L'] as const) f.palm(s, norm3(cross3([1, 0, 0], norm3(sub3(f.j(`hand${s}`), f.j(`wrist${s}`))))));
  return f.pose(view, { note, props: [...inclineBench(angle), BAR], marks: x.marks, camera: x.camera });
};

const startF = inclineLifter(ANGLE, TOP);
const endF = inclineLifter(ANGLE, bottom());
const start = make(startF, ANGLE, 'side', 'Top: bench at about 35°, arms straight, bar over the shoulders.');
const end = make(endF, ANGLE, 'side', 'Bottom: bar on the upper chest just below the collarbones, forearms about vertical, elbows about 50° from the torso.');

// Elbow flare, seen square-on to the torso (camera tilted to the bench angle).
const FACE = { yaw: 0, pitch: 90 - ANGLE };
function flareMarks(f: Figure): Mark[] {
  const sh = f.j('shoulderL');
  const el = f.j('elbowL');
  const down = chestDir(f, [0, -1, 0]);
  const arm: V3 = [el[0] - sh[0], el[1] - sh[1], el[2] - sh[2]];
  const n = Math.hypot(...arm);
  const deg = (Math.acos((arm[0] * down[0] + arm[1] * down[1] + arm[2] * down[2]) / n) * 180) / Math.PI;
  const b = madd3([0, 0, 0], down, 30);
  return [{ type: 'angle', at: 'shoulderL', a: 'elbowL', b: { joint: 'shoulderL', dx: b[0], dy: b[1], dz: b[2] }, label: `${Math.round(deg / 5) * 5}°` }];
}
const flaredF = inclineLifter(ANGLE, bottom(47, -5, [1, -0.15, 0]));
const flaredWrong = make(flaredF, ANGLE, 'front', 'Facing the lifter, bottom: upper arms straight out to the sides (about 90°), bar toward the neck.', {
  camera: FACE,
  marks: flareMarks(flaredF),
});
const flaredRight = make(endF, ANGLE, 'front', 'Facing the lifter, bottom: upper arms about 50° from the torso, bar to the upper chest.', {
  camera: FACE,
  marks: flareMarks(endF),
});

// Arching off the bench (side view, pressing).
const archWrong = make(inclineLifter(ANGLE, MIDWAY, { arch: true }), ANGLE, 'side', 'Pressing with the hips and lower back lifted off the seat, a big arch, torso flattened.');
const archRight = make(inclineLifter(ANGLE, MIDWAY), ANGLE, 'side', 'Pressing with the hips on the seat, upper back on the pad, a moderate arch, feet flat.');

// Wrists bent back at the bottom: hands tipped ~75° toward the head. Both figures use a camera from the right and
// toward the head, so the near plate sits clear of the wrist (in the exact side view it covers it), and a dashed line
// continues the forearm past the wrist.
const DEG = Math.PI / 180;
const WRIST_CAM = { yaw: 145, pitch: 8 };
const FOREARM_LINE: Mark[] = [{ type: 'line', from: { along: ['elbowR', 'wristR'], t: 0.55 }, to: { along: ['elbowR', 'wristR'], t: 1.75 }, dashed: true }];
const bentWrong = make(
  inclineLifter(ANGLE, bottom(GRIP, -13, [1, -1, 0.6], [0, Math.cos(75 * DEG), -Math.sin(75 * DEG)])),
  ANGLE,
  'side',
  'Bar at the chest, wrists bent far back: the bar sits behind the forearm line.',
  { marks: FOREARM_LINE, camera: WRIST_CAM },
);
const bentRight = make(endF, ANGLE, 'side', 'Bar at the chest, wrists nearly straight, bar stacked over the forearms.', { marks: FOREARM_LINE, camera: WRIST_CAM });

// Variations.
const varLowStart = make(inclineLifter(30, TOP), 30, 'side', 'Low incline (about 30°), top: arms straight, bar over the shoulders.');
const varLow = make(inclineLifter(30, bottom()), 30, 'side', 'Low incline (about 30°), bottom: bar on the upper chest.');
const varSteepStart = make(inclineLifter(50, TOP), 50, 'side', 'Steep incline (about 50°), top: arms straight, bar over the shoulders.');
const varSteep = make(inclineLifter(50, bottom(GRIP, -9)), 50, 'side', 'Steep incline (about 50°), bottom: bar touches higher, near the collarbones.');
// Grip width: facing the lifter square-on to the torso, so the hand spacing and the palms show.
const varCloseStart = make(inclineLifter(ANGLE, topAt(25)), ANGLE, 'front', 'Close grip, top: hands about shoulder width, arms straight.', { camera: FACE });
const varClose = make(
  inclineLifter(ANGLE, bottom(25, -15, [0.35, -1, 0.9])),
  ANGLE,
  'front',
  'Close grip, bottom: hands about shoulder width, elbows tucked about 20-30° from the torso, bent more.',
  { camera: FACE },
);

export default (): Record<string, Pose> => ({
  start,
  end,
  'elbows-flared-wrong': flaredWrong,
  'elbows-flared-right': flaredRight,
  'arching-off-bench-wrong': archWrong,
  'arching-off-bench-right': archRight,
  'wrists-bent-back-wrong': bentWrong,
  'wrists-bent-back-right': bentRight,
  'var-low-incline-start': varLowStart,
  'var-low-incline-end': varLow,
  'var-steep-incline-start': varSteepStart,
  'var-steep-incline-end': varSteep,
  'var-close-grip-start': varCloseStart,
  'var-close-grip-end': varClose,
});
