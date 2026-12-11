import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add3, front, frontOf, ik, mirror, mul3, side, sideOf, trunk, type Trunk, type V, type V3 } from '../fk';

/*
 * Dumbbell lateral raise, standing, elbows softly bent, arms raised in the scapular plane (about 25° in
 * front of the body). Arms are placed in 3D (x = front view's x with the figure's right side negative,
 * y up, z = side view's x). Dumbbell handles run front to back: end-on from the front, profile from the side.
 */
const dir = (forward: number, drop: number): V3 => {
  const f = (forward * Math.PI) / 180;
  const d = (drop * Math.PI) / 180;
  return [-Math.cos(f) * Math.cos(d), -Math.sin(d), Math.sin(f) * Math.cos(d)];
};
interface ArmDirs {
  upper: V3;
  fore: V3;
}
const DOWN: ArmDirs = { upper: [-0.16, -0.98, 0.1], fore: [-0.06, -0.95, 0.3] };
const UP_TOP: ArmDirs = { upper: dir(25, 4), fore: dir(32, 14) };
const HALF: ArmDirs = { upper: dir(22, 45), fore: dir(30, 52) };

function arm(s: V3, a: ArmDirs) {
  const elbow = add3(s, mul3(a.upper, 33));
  const wrist = add3(elbow, mul3(a.fore, 26));
  return { elbow, wrist, hand: add3(wrist, mul3(a.fore, 7.5)) };
}

// ---- front view
const S3: V3 = [-18.8, 144, 1];
function frontPose(a: ArmDirs, note: string, db: 'end' | 'down' | 'level' = 'end', marks: Mark[] = []): Pose {
  const r = arm(S3, a);
  const R = {
    shoulderR: frontOf(S3),
    elbowR: frontOf(r.elbow),
    wristR: frontOf(r.wrist),
    handR: frontOf(r.hand),
    hipR: [-9, 93] as V,
    kneeR: [-10, 50] as V,
    ankleR: [-10, 7] as V,
    toeR: [-13, 2] as V,
  };
  const dumbbell = (side: 'R' | 'L'): Prop => {
    const at = side === 'R' ? { mid: ['wristR', 'handR'] as ['wristR', 'handR'] } : { mid: ['wristL', 'handL'] as ['wristL', 'handL'] };
    return db === 'down'
      ? { type: 'dumbbell', at, orientation: 'side', angle: side === 'R' ? 70 : -70 }
      : { type: 'dumbbell', at, orientation: 'end' };
  };
  return front(
    {
      head: [0, 166],
      neck: [0, 148],
      thorax: [0, 125],
      lumbar: [0, 108],
      pelvis: [0, 93],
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
    { note, props: [dumbbell('R'), dumbbell('L')], marks },
  );
}
const start = frontPose(DOWN, 'Start: dumbbells at the sides, elbows softly bent, standing tall.');
const end = frontPose(UP_TOP, 'Top: arms out to shoulder height, a little in front of the body, elbows soft.');

// Thumbs down: shoulder turned in, so the hand rolls over and the dumbbell's front end points down.
const thumbLabel = (text: string): Mark[] => [{ type: 'label', at: { joint: 'handR', dy: 13 }, text, anchor: 'middle' }];
const thumbsWrong = frontPose(UP_TOP, 'Top: shoulder turned in, thumbs pointing down.', 'down', thumbLabel('thumb down'));
const thumbsRight = frontPose(UP_TOP, 'Top: thumbs level, arms a little in front of the body.', 'level', thumbLabel('thumb level'));

// ---- side view: heaving with a backward lean and bent knees vs still torso with a slight forward lean.
function sidePose(t: Trunk, knee: V, a: ArmDirs, note: string, hip?: V): Pose {
  const s: V3 = [-19, t.shoulder[1], t.shoulder[0]];
  const r = arm(s, a);
  return side(
    {
      head: t.head,
      neck: t.neck,
      thorax: t.thorax,
      lumbar: t.lumbar,
      pelvis: t.pelvis,
      shoulderR: t.shoulder,
      elbowR: sideOf(r.elbow),
      wristR: sideOf(r.wrist),
      handR: sideOf(r.hand),
      hipR: hip ?? t.pelvis,
      kneeR: knee,
      ankleR: [0, 7],
      toeR: [19, 3],
    },
    { note, props: [{ type: 'dumbbell', at: { mid: ['wristR', 'handR'] }, orientation: 'side' }] },
  );
}
const HEAVE_HIP: V = [-3, 89];
const HEAVE = trunk(HEAVE_HIP, [-14, -18, -20], -12, [0, -5]);
const swingWrong = sidePose(HEAVE, ik(HEAVE_HIP, [0, 7], 44, 43, 1), HALF, 'Torso leaning back with the knees bent, heaving the dumbbells up.');
const STILL = trunk([-1, 92.5], [8, 10, 8], 10, [0, -5]);
const swingRight = sidePose(STILL, [3, 50], HALF, 'Torso still with a slight forward lean, soft knees.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'swinging-wrong': swingWrong,
  'swinging-right': swingRight,
  'thumbs-down-wrong': thumbsWrong,
  'thumbs-down-right': thumbsRight,
});
