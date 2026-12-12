import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure, type V3 } from '../fk3d';

/*
 * Lifter lying face up on a flat bench (pad top at y = 44), head toward −z, feet flat on the floor.
 * Medium grip: wrists 24 cm outside the shoulder joints. Shoulder blades pulled back, moderate natural arch.
 * Bottom: bar touching the lower chest, forearms vertical, upper arms about 50° from the torso (seen from above).
 */
const DEG = Math.PI / 180;
const BENCH: Prop[] = [
  { type: 'frame', from: [0, 36, -82], to: [0, 0, -82], width: 3 },
  { type: 'frame', from: [0, 36, 0], to: [0, 0, 0], width: 3 },
  { type: 'pad', from: [0, 40, -95], to: [0, 40, 12], thickness: 8, width: 28 },
];
const BAR: Prop = { type: 'barbell', at: { mid: ['wristR', 'handR', 'wristL', 'handL'] }, plates: 'medium' };
const ANKLE_X = 22;
const ANKLE_Z = 38;
const GRIP = 43; // wrist distance from the middle (24 cm outside the shoulder)

type Arms = (f: Figure) => void;

/** Natural arch: the lower back lifts a little off the pad, upper back and shoulder blades on it. */
function lifter(arms: Arms, o: { bridge?: boolean } = {}): Figure {
  const f = figure({ pelvis: [0, 57, 0], pitch: -90 });
  if (o.bridge) f.spine({ flex: [10, -45.4, 11.9] }).head({ flex: 25 });
  else f.spine({ flex: [10.8, -18.6, -0.2] }).head({ flex: 10 });
  f.shoulder('both', { protract: -8 });
  if (o.bridge) f.at('neck', [0, 54.5, -53.6]);
  for (const s of ['R', 'L'] as const) {
    const sgn = s === 'R' ? -1 : 1;
    f.legTo(s, [sgn * ANKLE_X, 7, ANKLE_Z], { foot: 'flat', toeOut: 15, pole: [sgn * 0.3, 1, 0.4] });
  }
  arms(f);
  return f;
}

/** Wrists on given points (x mirrored), elbows toward `pole` (x mirrored), hands up (or tipped toward the head). */
function grip(wrist: (f: Figure, s: 'R' | 'L') => V3, pole: V3, wristBack = 0): Arms {
  const hand: V3 = [0, Math.cos(wristBack * DEG), -Math.sin(wristBack * DEG)];
  return (f) => {
    for (const s of ['R', 'L'] as const) {
      const sgn = s === 'R' ? -1 : 1;
      f.armTo(s, wrist(f, s), { pole: [sgn * pole[0], pole[1], pole[2]], hand });
    }
    // Overhand grip on a bar along x: palms toward the feet, turning up as the wrist bends back (bar axis × hand).
    f.palm('both', [0, Math.sin(wristBack * DEG), Math.cos(wristBack * DEG)]);
  };
}
const side = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);

// Lockout: arms straight over the shoulders (wider or closer grips reach a little less high).
const TOP_AT = (gripX = GRIP, pole: V3 = [1, 0, 0.3]) =>
  grip((f, s) => {
    const sh = f.j(`shoulder${s}`);
    const dx = Math.abs(side(s) * gripX - sh[0]);
    return [side(s) * gripX, sh[1] + Math.sqrt(Math.max(0, 58.4 ** 2 - dx * dx)), sh[2] + 2];
  }, pole);
const TOP = TOP_AT();
// Bottom: bar on the lower chest, forearms vertical.
const BOTTOM_Y = 70.5; // wrist height at the bottom (bar just above the lower chest)
const BOTTOM = (gripX = GRIP, z = -31, pole: V3 = [1, -1, 0.5], back = 0) => grip((_f, s) => [side(s) * gripX, BOTTOM_Y, z], pole, back);
// Halfway up.
const MIDWAY = grip((f, s) => {
  const sh = f.j(`shoulder${s}`);
  return [side(s) * GRIP, sh[1] + 36, sh[2] + 8];
}, [1, -0.6, 0.4]);

const pose = (f: Figure, view: Pose['view'], note: string, marks?: Mark[]): Pose => f.pose(view, { note, props: [...BENCH, BAR], marks });

const start = pose(lifter(TOP), 'side', 'Top: arms straight, bar over the shoulders.');
const endF = lifter(BOTTOM());
const end = pose(endF, 'side', 'Bottom: bar on the lower chest, forearms vertical, elbows about 45-60° from the torso.');

// Wrists bent back: same bar spot, hand tipped ~78° toward the head, so the bar sits behind the forearm line.
// Both figures use a camera from the right and toward the head, so the near plate sits clear of the wrist
// (in the exact side view it covers it), and a dashed line continues the forearm past the wrist.
const WRIST_CAM = { yaw: 145, pitch: 8 };
const FOREARM_LINE: Mark[] = [{ type: 'line', from: { along: ['elbowR', 'wristR'], t: 0.55 }, to: { along: ['elbowR', 'wristR'], t: 1.75 }, dashed: true }];
const wristPose = (f: Figure, note: string): Pose => f.pose('side', { note, props: [...BENCH, BAR], marks: FOREARM_LINE, camera: WRIST_CAM });
const bentBack = wristPose(lifter(BOTTOM(GRIP, -31, [1, -1, 0.5], 78)), 'Bar at the chest, wrists bent back about 75-80°: the bar sits behind the forearm line.');
const bentRight = wristPose(endF, 'Bar at the chest, wrists straight: the bar sits over the forearm line.');

// Hips lifted into a bridge vs hips on the bench.
const hipsWrong = pose(lifter(MIDWAY, { bridge: true }), 'side', 'Pressing with the hips lifted off the bench and the lower back arched hard.');
const hipsRight = pose(lifter(MIDWAY), 'side', 'Pressing with the hips on the bench and a moderate natural arch.');

// Elbow flare, seen from above at the bottom: upper arms straight out (~90°) vs about 45-50° from the torso.
function flareAngle(f: Figure): number {
  const sh = f.j('shoulderL');
  const el = f.j('elbowL');
  return (Math.atan2(Math.abs(el[0] - sh[0]), el[2] - sh[2]) * 180) / Math.PI;
}
const angleMark = (f: Figure): Mark[] => [
  { type: 'angle', at: 'shoulderL', a: 'elbowL', b: { joint: 'shoulderL', dz: 30 }, label: `${Math.round(flareAngle(f) / 5) * 5}°` },
];
const flaredF = lifter(BOTTOM(46, -47, [1, -0.25, 0]));
const flaredWrong = pose(flaredF, 'top', 'Seen from above, bottom: upper arms straight out to the sides (about 90°), bar over the upper chest near the neck.', angleMark(flaredF));
const flaredRight = pose(endF, 'top', 'Seen from above, bottom: upper arms about 45-50° from the torso, elbows toward the hips, bar over the lower chest.', angleMark(endF));

// Grip width: seen from above and from the feet end, so the grip width and the palms (toward the feet) both show.
// Wide grip: wrists 35 cm outside the shoulders (hands about 2× shoulder width, well inside the collars), elbows
// about 70° from the torso at the bottom: wider than the main grip, but clearly not the 90° flare of the mistake.
const WIDE = 54;
const WIDE_Z = -37;
const WIDE_POLE: V3 = [1, -0.6, 0.35];
const GRIP_CAM = { yaw: 0, pitch: 58 };
const gripPose = (f: Figure, note: string): Pose => f.pose('top', { note, props: [...BENCH, BAR], camera: GRIP_CAM });
const varWideStart = gripPose(lifter(TOP_AT(WIDE, [1, -0.3, 0.3])), 'Wide grip, top: hands about twice shoulder width, arms straight and angled out.');
const varWideEnd = gripPose(lifter(BOTTOM(WIDE, WIDE_Z, WIDE_POLE)), 'Wide grip, bottom: hands about twice shoulder width, forearms about vertical, elbows about 70° from the torso (not flared to 90°).');
const varCloseStart = gripPose(lifter(TOP_AT(25, [0.35, -0.3, 0.9])), 'Close grip, top: hands about shoulder width, arms straight over the shoulders.');
const varCloseEnd = gripPose(lifter(BOTTOM(25, -25, [0.35, -1, 0.9])), 'Close grip, bottom: hands about shoulder width, elbows tucked about 20-30° from the torso, bent more.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'elbows-flared-wrong': flaredWrong,
  'elbows-flared-right': flaredRight,
  'wrists-bent-back-wrong': bentBack,
  'wrists-bent-back-right': bentRight,
  'hips-off-bench-wrong': hipsWrong,
  'hips-off-bench-right': hipsRight,
  'var-wide-grip-start': varWideStart,
  'var-wide-grip-end': varWideEnd,
  'var-close-grip-start': varCloseStart,
  'var-close-grip-end': varCloseEnd,
});
