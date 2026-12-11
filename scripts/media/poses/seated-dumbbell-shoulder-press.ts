import type { Pose, Prop } from '../../../src/schema/pose';
import { add3, front, frontOf, mirror, mul3, side, sideOf, trunk, unit3, type Trunk, type V, type V3 } from '../fk';

/*
 * Seated dumbbell shoulder press on an upright bench (backrest about vertical), palms forward, feet flat.
 * Arms are placed in 3D (x = front view's x with the figure's right side negative, y up, z = side view's x).
 * Bottom: upper arms out to the sides about 30° in front of the body, elbows a little below the shoulders,
 * forearms vertical. Top: arms straight, dumbbells above the shoulders.
 * Dumbbells: handle left-right, so the front view sees them from the side and the side view end-on.
 */
const PELVIS: V = [0, 56];
const KNEE: V = [43.6, 50.2];
const ANKLE: V = [46, 7];

/** Upper arm direction: `forward` degrees in front of the body's plane, `drop` degrees below horizontal. */
const upperDir = (forward: number, drop: number): V3 => {
  const f = (forward * Math.PI) / 180;
  const d = (drop * Math.PI) / 180;
  return [-Math.cos(f) * Math.cos(d), -Math.sin(d), Math.sin(f) * Math.cos(d)];
};

interface Arm {
  elbow: V3;
  wrist: V3;
  hand: V3;
}
/** Bottom: elbow placed by direction, forearm vertical, hand up. */
function bottom(s: V3, forward: number): Arm {
  const elbow = add3(s, mul3(upperDir(forward, 12), 33));
  const wrist = add3(elbow, [0, 26, 0]);
  return { elbow, wrist, hand: add3(wrist, [0, 7.5, 0]) };
}
/** Arm along a given shoulder→wrist direction, elbow on the way (straight arm when `len` = 59). */
function along(s: V3, dir: V3, len: number, pole: V3): Arm {
  const u = unit3(dir);
  // Elbow by the law of cosines in the plane of u and the pole.
  const x = (33 * 33 - 26 * 26 + len * len) / (2 * len);
  const h = Math.sqrt(Math.max(0, 33 * 33 - x * x));
  const p = unit3(add3(pole, mul3(u, -(pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2]))));
  const elbow = add3(s, add3(mul3(u, x), mul3(p, h)));
  const wrist = add3(s, mul3(u, len));
  return { elbow, wrist, hand: add3(wrist, [0, 7.5, 0]) };
}

const UP = trunk(PELVIS, [-2, 0, -2], -1, [0, -5]);
const sh = (t: Trunk): V3 => [-18.8, t.shoulder[1], t.shoulder[0]];
const BOTTOM = bottom(sh(UP), 30);
const TOP = along(sh(UP), [-2, 57.5, 9], 58.4, [-1, -0.3, 0.3]);

// ---- front view (animation), heights from the side-view body
function frontPose(t: Trunk, a: Arm, note: string): Pose {
  const R = {
    shoulderR: frontOf(sh(t)),
    elbowR: frontOf(a.elbow),
    wristR: frontOf(a.wrist),
    handR: frontOf(a.hand),
    hipR: [-9, PELVIS[1]] as V,
    kneeR: [-14, KNEE[1]] as V,
    ankleR: [-14, ANKLE[1]] as V,
    toeR: [-16, 2] as V,
  };
  return front(
    {
      head: [0, t.head[1]],
      neck: [0, t.neck[1]],
      thorax: [0, t.thorax[1]],
      lumbar: [0, t.lumbar[1]],
      pelvis: [0, PELVIS[1]],
      ...R,
      shoulderL: mirror(R.shoulderR),
      elbowL: mirror(R.elbowR),
      wristL: mirror(R.wristR),
      handL: mirror(R.handR),
      hipL: mirror(R.hipR),
      kneeL: mirror(R.kneeR),
      ankleL: mirror(R.ankleR),
      toeL: mirror(R.toeR),
    },
    {
      note,
      props: [
        { type: 'pad', from: [0, 50], to: [0, 132], thickness: 34 },
        { type: 'frame', from: [0, 40], to: [0, 0], width: 4 },
        { type: 'pad', from: [-22, 44], to: [22, 44], thickness: 8 },
        { type: 'dumbbell', at: { mid: ['wristR', 'handR'] }, orientation: 'side' },
        { type: 'dumbbell', at: { mid: ['wristL', 'handL'] }, orientation: 'side' },
      ],
    },
  );
}
const start = frontPose(UP, BOTTOM, 'Bottom: dumbbells beside the shoulders, elbows a little below them and slightly forward.');
const end = frontPose(UP, TOP, 'Top: arms straight, dumbbells above the shoulders.');

// ---- side view (mistakes)
const sideProps: Prop[] = [
  { type: 'frame', from: [-14, 40], to: [-14, 0], width: 3 },
  { type: 'frame', from: [16, 40], to: [16, 0], width: 3 },
  { type: 'pad', from: [-22, 44], to: [24, 44], thickness: 8 },
  { type: 'pad', from: [-18, 50], to: [-18, 134], thickness: 8 },
  { type: 'dumbbell', at: { mid: ['wristR', 'handR'] }, orientation: 'end' },
];
function sidePose(t: Trunk, a: Arm, note: string, pelvis: V = PELVIS): Pose {
  return side(
    {
      head: t.head,
      neck: t.neck,
      thorax: t.thorax,
      lumbar: t.lumbar,
      pelvis: t.pelvis,
      shoulderR: t.shoulder,
      elbowR: sideOf(a.elbow),
      wristR: sideOf(a.wrist),
      handR: sideOf(a.hand),
      hipR: pelvis,
      kneeR: [pelvis[0] + 43.6, 50.2],
      ankleR: [pelvis[0] + 46, 7],
      toeR: [pelvis[0] + 65, 3],
    },
    { note, props: sideProps },
  );
}
// Mid-press: dumbbells at about head height.
const halfway = (t: Trunk): Arm => along(sh(t), [-6, 38, 10], 40, [-1, -0.6, 0.2]);
const SLID: V = [9, 56];
const ARCH = trunk(SLID, [-30, -6, 4], 2, [0, -5]);
const archWrong = sidePose(ARCH, halfway(ARCH), 'Pressing with the lower back arched off the backrest, hips slid forward.', SLID);
const archRight = sidePose(UP, halfway(UP), 'Back against the pad, ribs down, feet planted.');

const behindWrong = sidePose(UP, bottom(sh(UP), -22), 'Bottom: elbows pulled back behind the line of the torso.');
const behindRight = sidePose(UP, BOTTOM, 'Bottom: elbows slightly in front of the body (about 30°).');

export default (): Record<string, Pose> => ({
  start,
  end,
  'arching-back-wrong': archWrong,
  'arching-back-right': archRight,
  'elbows-behind-wrong': behindWrong,
  'elbows-behind-right': behindRight,
});
