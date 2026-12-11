import type { Pose, Prop } from '../../../src/schema/pose';
import { add3, arm3, front, frontOf, mirror, mirror3, mul3, side, sideOf, trunk, unit3, type V, type V3 } from '../fk';

/*
 * High-to-low cable crossover. The lifter stands one step in front of the line between two high pulleys
 * (towers about 50 cm behind the body, pulleys 205 cm up). The elbows keep a soft bend of about 30°,
 * so the wrist stays 57 cm from the shoulder and travels on a sphere around it.
 * Arms are placed in 3D (x = front view's x with the figure's right side negative, y up, z forward)
 * and projected: front view draws (x, y), side view draws (z, y).
 * The forearm turns more than 150° in the front view, so the animation has a mid keyframe (72% along the arc).
 */
const S3: V3 = [-19, 144, 0];
const REACH = 57; // shoulder to wrist with a 30° elbow bend (33 + 26 cm bones)
// Direction from the shoulder to the wrist, and where the elbow points.
const OPEN: V3 = unit3([-53, 21, -8]); // arms up and out toward the pulleys, chest stretched
const OPEN_POLE: V3 = unit3([0, -1, -0.4]); // elbow sags below the shoulder-hand line: the bend shows from the front
const CLOSED: V3 = unit3([14, -27, 48]); // hands together in front of the lower chest
const CLOSED_POLE: V3 = unit3([-0.7, -0.4, -0.2]); // elbow out to the side and a little down
/** Fraction of the arc used for the mid keyframe: 0.72 keeps the in-between frames within 8 cm of the true 3D arc. */
const MID_ARC = 0.72;

function slerp(a: V3, b: V3, g: number): V3 {
  const d = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
  const s = Math.sin(d);
  return add3(mul3(a, Math.sin((1 - g) * d) / s), mul3(b, Math.sin(g * d) / s));
}
/** Wrist direction and elbow pole at fraction `g` of the sweep. */
const arc = (g: number): [V3, V3] => [slerp(OPEN, CLOSED, g), unit3(add3(mul3(OPEN_POLE, 1 - g), mul3(CLOSED_POLE, g)))];

const PULLEY: V = [-95, 205];
const towers: Prop[] = [
  { type: 'frame', from: [-101, 0], to: [-101, 214], width: 4 },
  { type: 'frame', from: [101, 0], to: [101, 214], width: 4 },
];

type Arm = { elbow: V3; wrist: V3; hand: V3 };

/** Right arm: wrist REACH cm from the shoulder along `dir`; `locked` straightens the elbow along the same line. */
function rightArm(shoulder: V3, dir: V3, pole: V3, locked: boolean): Arm {
  if (!locked) return arm3(shoulder, add3(shoulder, mul3(dir, REACH)), pole);
  const at = (k: number): V3 => add3(shoulder, mul3(dir, k));
  return { elbow: at(33), wrist: at(59), hand: at(66.5) };
}

function frontPose(dir: V3, pole: V3, note: string, locked = false): Pose {
  const r = rightArm(S3, dir, pole, locked);
  const l = { elbow: mirror3(r.elbow), wrist: mirror3(r.wrist), hand: mirror3(r.hand) };
  return front(
    {
      head: [0, 166],
      neck: [0, 148],
      thorax: [0, 125],
      lumbar: [0, 108],
      pelvis: [0, 93],
      shoulderR: frontOf(S3),
      elbowR: frontOf(r.elbow),
      wristR: frontOf(r.wrist),
      handR: frontOf(r.hand),
      hipR: [-9, 93],
      kneeR: [-11, 50],
      ankleR: [-12, 7],
      toeR: [-15, 2],
      shoulderL: frontOf(mirror3(S3)),
      elbowL: frontOf(l.elbow),
      wristL: frontOf(l.wrist),
      handL: frontOf(l.hand),
      hipL: [9, 93],
      kneeL: [11, 50],
      ankleL: [12, 7],
      toeL: [15, 2],
    },
    {
      note,
      props: [
        ...towers,
        { type: 'cable', from: { mid: ['wristR', 'handR'] }, to: PULLEY, handle: 'single' },
        { type: 'cable', from: { mid: ['wristL', 'handL'] }, to: mirror(PULLEY), handle: 'single' },
      ],
    },
  );
}

const start = frontPose(...arc(0), 'Start: arms up and out toward the high pulleys, elbows softly bent.');
const mid = frontPose(...arc(MID_ARC), 'Most of the way: arms sweeping forward and down in a wide arc.');
const end = frontPose(...arc(1), 'End: hands together in front of the lower chest, same soft elbow bend.');
const lockedWrong = frontPose(OPEN, OPEN_POLE, 'Start: arms out wide with the elbows locked straight.', true);
const lockedRight = frontPose(OPEN, OPEN_POLE, 'Start: arms out wide, elbows softly bent and kept at that angle.');

// ---- side view at the end position: hunched with the shoulders rolled forward vs chest up.
function sidePose(lean: [number, number, number], head: number, sh: V, note: string): Pose {
  const t = trunk([-4, 92], lean, head, sh);
  const s3: V3 = [-19, t.shoulder[1], t.shoulder[0]];
  const a = rightArm(s3, CLOSED, CLOSED_POLE, false);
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
      hipR: t.pelvis,
      kneeR: [1, 49.5],
      ankleR: [0, 7],
      toeR: [19, 3],
    },
    {
      note,
      props: [
        { type: 'frame', from: [-56, 0], to: [-56, 214], width: 4 },
        { type: 'cable', from: { mid: ['wristR', 'handR'] }, to: [-50, 205], handle: 'single', layer: 'back' },
      ],
    },
  );
}
const roundedWrong = sidePose([10, 28, 42], 28, [5.5, -3], 'End: upper back hunched, shoulders rolled forward, chest caved in, head forward.');
const roundedRight = sidePose([8, 10, 4], 6, [-1, -5.5], 'End: slight forward lean from the hips, chest up, shoulders down and back.');

export default (): Record<string, Pose> => ({
  start,
  mid,
  end,
  'elbows-locked-wrong': lockedWrong,
  'elbows-locked-right': lockedRight,
  'shoulders-rolling-forward-wrong': roundedWrong,
  'shoulders-rolling-forward-right': roundedRight,
});
