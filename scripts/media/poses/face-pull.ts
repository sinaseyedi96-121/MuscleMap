import type { Pose, Prop } from '../../../src/schema/pose';
import { add3, arm3, HEAD_UPRIGHT, mul3, side, sideOf, trunk, unit3, UPRIGHT, type Trunk, type V, type V3 } from '../fk';

/*
 * Face pull with a rope from a pulley at face height, standing, feet parallel. Side view.
 * Arms are placed in 3D (x = front view's x with the figure's right side negative, y up, z = side view's x):
 * at the end the elbows are out to the sides at shoulder height and the hands beside the ears.
 * Seen from the side the upper arm swings from pointing forward to pointing back past the viewer, so the
 * animation has a mid keyframe with the elbow out to the side, a little above the shoulder.
 */
const PULLEY: V = [106, 166];
const props: Prop[] = [
  { type: 'frame', from: [113, 0], to: [113, 205], width: 5 },
  { type: 'cable', from: { mid: ['wristR', 'handR'] }, to: PULLEY, handle: 'rope' },
];

type ArmSpec = { wrist: V3; pole: V3 } | { upper: V3; fore: V3 };
const HAND_DIR: V3 = [0, 0.55, 0.85];

function pose(t: Trunk, arm: ArmSpec, note: string, knee: V = [2, 50], hip?: V): Pose {
  const s: V3 = [-19, t.shoulder[1], t.shoulder[0]];
  let a: { elbow: V3; wrist: V3; hand: V3 };
  if ('wrist' in arm) a = arm3(s, add3(s, arm.wrist), arm.pole, HAND_DIR);
  else {
    const elbow = add3(s, mul3(unit3(arm.upper), 33));
    const wrist = add3(elbow, mul3(unit3(arm.fore), 26));
    a = { elbow, wrist, hand: add3(wrist, mul3(unit3(HAND_DIR), 7.5)) };
  }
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
      hipR: hip ?? t.pelvis,
      kneeR: knee,
      ankleR: [0, 7],
      toeR: [19, 3],
    },
    { note, props },
  );
}

const TALL = trunk([0, 93], UPRIGHT, HEAD_UPRIGHT, [0, -5]);
// Start: arms reaching toward the pulley, elbows soft. End: elbows out at shoulder height, hands by the ears.
const REACH: ArmSpec = { wrist: [7, 15, 55], pole: [-0.3, -1, 0] };
const HALF: ArmSpec = { upper: [-32, 8, 0], fore: [12, 14, 18] };
const PULLED: ArmSpec = { upper: [-31.4, 0, -10], fore: [6, 24.5, 9] };
const start = pose(TALL, REACH, 'Start: standing tall, arms reaching toward the pulley at face height.');
const mid = pose(TALL, HALF, 'Halfway: elbows travelling out and back at about shoulder height.');
const end = pose(TALL, PULLED, 'End: elbows out at shoulder height, hands beside the ears, rope pulled apart.');

const LEAN = trunk([4, 92], [-16, -22, -24], -14, [0, -5]);
const leanWrong = pose(LEAN, PULLED, 'End: torso leaning far back, using body weight.', [4, 49.5]);
const leanRight = pose(TALL, PULLED, 'End: standing tall, torso still.');

const HUNCH = trunk([0, 93], [2, 10, 22], 22, [4, -4]);
const lowWrong = pose(HUNCH, { wrist: [5, -14, 20], pole: [-0.6, -1, -0.5] }, 'End: elbows below the hands, rope pulled to the chest, shoulders rolled forward.');
const lowRight = pose(TALL, PULLED, 'End: elbows at about shoulder height, hands beside the ears.');

export default (): Record<string, Pose> => ({
  start,
  mid,
  end,
  'leaning-back-wrong': leanWrong,
  'leaning-back-right': leanRight,
  'elbows-low-wrong': lowWrong,
  'elbows-low-right': lowRight,
});
