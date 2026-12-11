import type { Pose, Prop } from '../../../src/schema/pose';
import { add3, arm3, front, frontOf, mirror, side, sideOf, trunk, type Trunk, type V, type V3 } from '../fk';

/*
 * Reverse pec deck (rear-delt fly), seated facing the machine with the chest on the pad, neutral grip,
 * elbows soft. The front-view figure is symmetric, so it also reads as seen from behind: the chest pad and
 * column are drawn behind the body (where they are from that side). Arms are placed in 3D
 * (x = front view's x with the figure's right side negative, y up, z forward = side view's x).
 */
const PELVIS: V = [0, 56];
const KNEE: V = [43.6, 50.2];
const ANKLE: V = [46, 7];
const TOE: V = [65, 3];

const UP = trunk(PELVIS, [-1, 1, -1], 0, [0, -5]);
const S3 = (t: Trunk, x = -18.8, dy = 0): V3 => [x, t.shoulder[1] + dy, t.shoulder[0]];
// Wrist relative to the shoulder and the direction the soft elbow points.
const FORWARD = { rel: [-12, 0, 56.2] as V3, pole: [-0.3, -1, 0] as V3 }; // hands a little wider than the shoulders, elbow bend pointing down: the on-screen arm turns only ~50°
const HALF = { rel: [-41, -3, 40] as V3, pole: [-0.5, 0.2, -0.7] as V3 };
const OUT = { rel: [-57.4, 0, -6] as V3, pole: [0, 0.2, -1] as V3 };

const grip = (j: 'handR' | 'handL'): Prop => ({ type: 'frame', from: { joint: j, dy: -7 }, to: { joint: j, dy: 7 }, width: 3 });

function frontPose(arm: { rel: V3; pole: V3 }, note: string, shrug = 0): Pose {
  const s = S3(UP, shrug ? -18.6 : -18.8, shrug);
  const w = add3(S3(UP), arm.rel); // hands stay on the handles
  const a = arm3(s, w, arm.pole);
  const R = {
    shoulderR: frontOf(s),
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
      head: [0, UP.head[1]],
      neck: [0, UP.neck[1]],
      thorax: [0, UP.thorax[1]],
      lumbar: [0, UP.lumbar[1]],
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
        { type: 'frame', from: [0, 76], to: [0, 0], width: 5 },
        { type: 'pad', from: [0, 72], to: [0, 124], thickness: 30 },
        { type: 'frame', from: [0, 40], to: [0, 0], width: 4 },
        { type: 'pad', from: [-22, 44], to: [22, 44], thickness: 8 },
        grip('handR'),
        grip('handL'),
      ],
    },
  );
}
const start = frontPose(FORWARD, 'Start: arms straight out in front at shoulder height, chest on the pad.');
const end = frontPose(OUT, 'End: arms swept back out to the sides, in line with the shoulders.');
const shrugWrong = frontPose(OUT, 'Arms out, shoulders hiked up toward the ears.', 3.5);
const shrugRight = frontPose(OUT, 'Arms out, shoulders down, long neck.');

// ---- side view: chest on the pad vs leaning back away from it (arms halfway out).
function sidePose(t: Trunk, note: string): Pose {
  const s = S3(t);
  const a = arm3(s, add3(s, HALF.rel), HALF.pole);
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
      hipR: PELVIS,
      kneeR: KNEE,
      ankleR: ANKLE,
      toeR: TOE,
    },
    {
      note,
      props: [
        { type: 'frame', from: [-14, 40], to: [-14, 0], width: 3 },
        { type: 'frame', from: [14, 40], to: [14, 0], width: 3 },
        { type: 'pad', from: [-22, 44], to: [22, 44], thickness: 8 },
        { type: 'frame', from: [24, 70], to: [24, 0], width: 5 },
        { type: 'pad', from: [17, 72], to: [17, 124], thickness: 8 },
        grip('handR'),
      ],
    },
  );
}
const LEAN = trunk(PELVIS, [-10, -22, -24], -14, [0, -5]);
const padWrong = sidePose(LEAN, 'Torso leaning back away from the pad, lower back arched.');
const padRight = sidePose(UP, 'Chest against the pad, torso still.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'chest-off-pad-wrong': padWrong,
  'chest-off-pad-right': padRight,
  'shrugging-wrong': shrugWrong,
  'shrugging-right': shrugRight,
});
