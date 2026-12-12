import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { madd3, type Figure, type V3 } from '../fk3d';
import { palmOnHandle, sgnOf } from './dumbbell-bench-press';
import { chestDir, chestPt, inclineBench, inclineLifter } from './dumbbell-fly';

/*
 * Incline dumbbell press. Back pad at 35° (low incline 30°, steep 52°), hips on the seat, feet flat.
 * Top: arms straight up (vertical) over the upper chest, dumbbells a little closer than shoulder width, palms forward.
 * Bottom: dumbbells beside the upper chest, forearms about vertical, upper arms about 50° from the torso and a little
 * in front of it. Bottom wrist targets are in the chest frame (x left, y toward the head, z out of the chest).
 */
const ANGLE = 35;
type ArmFn = (f: Figure) => void;

function arms(at: (f: Figure, sgn: number) => V3, pole: V3, hand: V3 = [0, 1, 0]): ArmFn {
  return (f) => {
    for (const s of ['R', 'L'] as const) {
      const sgn = sgnOf(s);
      f.armTo(s, at(f, sgn), { pole: [sgn * pole[0], pole[1], pole[2]], hand });
    }
  };
}
const shoulder = (f: Figure, sgn: number) => f.j(sgn < 0 ? 'shoulderR' : 'shoulderL');
const TOP = arms((f, sgn) => {
  const sh = shoulder(f, sgn);
  return [sh[0] + sgn * 2, sh[1] + 57.3, sh[2] + 4];
}, [1, 0, 0.3]);
const bottom = (x = 40, y = -14, pole: V3 = [1, -1, 0.6]) => arms((f, sgn) => chestPt(f, [sgn * x, y, 10]), pole);
const MIDWAY = arms((f, sgn) => {
  const sh = shoulder(f, sgn);
  return [sgn * 36, sh[1] + 38, sh[2] + 6];
}, [1, -0.6, 0.4]);

/** Handles across (palms forward) or along the torso (palms facing each other). */
function dumbbells(f: Figure, neutral = false): Prop[] {
  const axis: V3 = neutral ? chestDir(f, [0, 1, 0]) : [1, 0, 0];
  for (const s of ['R', 'L'] as const) palmOnHandle(f, s, axis); // palms toward the feet, or toward each other
  return (['R', 'L'] as const).map((s) => ({ type: 'dumbbell', at: { mid: [`wrist${s}`, `hand${s}`] }, axis }) as Prop);
}
const make = (f: Figure, angle: number, view: Pose['view'], note: string, x: { marks?: Mark[]; camera?: { yaw: number; pitch: number }; neutral?: boolean } = {}): Pose =>
  f.pose(view, { note, props: [...inclineBench(angle), ...dumbbells(f, x.neutral)], marks: x.marks, camera: x.camera });

const startF = inclineLifter(ANGLE, TOP);
const endF = inclineLifter(ANGLE, bottom());
const start = make(startF, ANGLE, 'side', 'Top: bench at about 35°, arms straight over the upper chest, palms forward.');
const end = make(endF, ANGLE, 'side', 'Bottom: dumbbells beside the upper chest, forearms about vertical, elbows about 50° from the torso.');

// Elbow flare, seen square-on to the torso.
const FACE = { yaw: 0, pitch: 90 - ANGLE };
function flareMarks(f: Figure): Mark[] {
  const sh = f.j('shoulderL');
  const el = f.j('elbowL');
  const down = chestDir(f, [0, -1, 0]);
  const arm: V3 = [el[0] - sh[0], el[1] - sh[1], el[2] - sh[2]];
  const deg = (Math.acos((arm[0] * down[0] + arm[1] * down[1] + arm[2] * down[2]) / Math.hypot(...arm)) * 180) / Math.PI;
  const b = madd3([0, 0, 0], down, 30);
  return [{ type: 'angle', at: 'shoulderL', a: 'elbowL', b: { joint: 'shoulderL', dx: b[0], dy: b[1], dz: b[2] }, label: `${Math.round(deg / 5) * 5}°` }];
}
const flaredF = inclineLifter(ANGLE, bottom(46, -5, [1, -0.15, 0]));
const flaredWrong = make(flaredF, ANGLE, 'front', 'Facing the lifter, bottom: upper arms straight out to the sides (about 90°).', {
  camera: FACE,
  marks: flareMarks(flaredF),
});
const flaredRight = make(endF, ANGLE, 'front', 'Facing the lifter, bottom: upper arms about 50° from the torso, elbows slightly in front of the body.', {
  camera: FACE,
  marks: flareMarks(endF),
});

const archWrong = make(inclineLifter(ANGLE, MIDWAY, { arch: true }), ANGLE, 'side', 'Pressing up with the hips and lower back lifted off the bench in a bridge.');
const archRight = make(inclineLifter(ANGLE, MIDWAY), ANGLE, 'side', 'Pressing with the hips on the seat, back against the pad with its natural curve.');

const varLowStart = make(inclineLifter(30, TOP), 30, 'side', 'Low incline (about 30°), top: arms straight over the upper chest.');
const varLow = make(inclineLifter(30, bottom()), 30, 'side', 'Low incline (about 30°), bottom: dumbbells beside the upper chest.');
const varSteepStart = make(inclineLifter(52, TOP), 52, 'side', 'Steep incline (about 50-55°), top: arms straight up over the shoulders.');
const varSteep = make(inclineLifter(52, bottom(40, -11)), 52, 'side', 'Steep incline (about 50-55°), bottom: dumbbells beside the upper chest, torso more upright.');
const varNeutralStart = make(inclineLifter(ANGLE, TOP), ANGLE, 'three-quarter', 'Palms facing each other, top: arms straight, handles along the torso.', { neutral: true });
const varNeutral = make(
  inclineLifter(ANGLE, bottom(35, -16, [0.5, -1, 1])),
  ANGLE,
  'three-quarter',
  'Palms facing each other, bottom: handles along the torso, elbows closer to the body (about 30°).',
  { neutral: true },
);

export default (): Record<string, Pose> => ({
  start,
  end,
  'elbows-flared-wrong': flaredWrong,
  'elbows-flared-right': flaredRight,
  'arching-off-bench-wrong': archWrong,
  'arching-off-bench-right': archRight,
  'var-low-incline-start': varLowStart,
  'var-low-incline-end': varLow,
  'var-steep-incline-start': varSteepStart,
  'var-steep-incline-end': varSteep,
  'var-neutral-grip-start': varNeutralStart,
  'var-neutral-grip-end': varNeutral,
});
