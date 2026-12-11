import type { Pose, Prop } from '../../../src/schema/pose';
import { add, add3, armAngles, front, frontOf, ik, mirror, mul3, side, trunk, unit3, type Trunk, type V, type V3 } from '../fk';

/*
 * Overhead cable triceps extension with a rope, facing away from the pulley (behind the lifter at head
 * height), staggered stance with the near (right) leg in front, torso leaning forward about 15°.
 * Upper arms stay beside the head; the forearms swing from behind the head to straight overhead.
 * Side view gives all left joints (split stance). Arm angles use the dn() convention.
 */
const PELVIS: V = [-4, 90];
const HIP_L: V = [-6.5, 90];
const ANKLE_R: V = [22, 7];
const TOE_R: V = [41, 3];
const ANKLE_L: V = [-40, 12]; // back foot on the ball of the foot
const TOE_L: V = [-23, 3];
const KNEE_R = ik(PELVIS, ANKLE_R, 44, 43, 1);
const KNEE_L = ik(HIP_L, ANKLE_L, 44, 43, 1);
const sideProps: Prop[] = [
  { type: 'frame', from: [-74, 0], to: [-74, 215], width: 5 },
  { type: 'cable', from: { mid: ['wristR', 'handR'] }, to: [-66, 158], handle: 'rope', layer: 'back' },
];

function sidePose(t: Trunk, upper: number, fore: number, note: string, pelvis: V = PELVIS): Pose {
  const a = armAngles(t.shoulder, upper, fore);
  const hipL = add(pelvis, [-2.5, 0]);
  return side(
    {
      head: t.head,
      neck: t.neck,
      thorax: t.thorax,
      lumbar: t.lumbar,
      pelvis: t.pelvis,
      shoulderR: t.shoulder,
      elbowR: a.elbow,
      wristR: a.wrist,
      handR: a.hand,
      hipR: pelvis,
      kneeR: ik(pelvis, ANKLE_R, 44, 43, 1),
      ankleR: ANKLE_R,
      toeR: TOE_R,
      shoulderL: add(t.shoulder, [-1.5, 0.5]),
      elbowL: add(a.elbow, [-1.5, 0.5]),
      wristL: add(a.wrist, [-1.5, 0.5]),
      handL: add(a.hand, [-1.5, 0.5]),
      hipL,
      kneeL: ik(hipL, ANKLE_L, 44, 43, 1),
      ankleL: ANKLE_L,
      toeL: TOE_L,
    },
    { note, props: sideProps },
  );
}

const LEAN = trunk(PELVIS, [14, 16, 14], 2, [0, -5]); // head upright so it shows behind the raised arm
const UPPER = 153; // upper arms up beside the head, a little forward
const start = sidePose(LEAN, UPPER, -62, 'Start: upper arms beside the head, elbows bent, rope behind the head.');
const end = sidePose(LEAN, UPPER, 152, 'End: arms straight overhead, upper arms still beside the head.');

const ARCH_PELVIS: V = [3, 88.5];
const ARCH = trunk(ARCH_PELVIS, [-10, -24, -18], -8, [0, -5]);
const archWrong = sidePose(ARCH, 175, 170, 'Ribs flared, lower back arched, hips pushed forward.', ARCH_PELVIS);
const archRight = sidePose(LEAN, UPPER, 152, 'Staggered stance, ribs down, abs braced.');

// ---- front view: elbows forward about shoulder-width apart vs flared out to the sides (start position).
// Heights from the side-view trunk; arms placed in 3D (x = front x, figure's right negative; y up; z forward).
function frontPose(upper: V3, fore: V3, note: string): Pose {
  const s: V3 = [-18.8, LEAN.shoulder[1], 0];
  const elbow = add3(s, mul3(unit3(upper), 33));
  const wrist = add3(elbow, mul3(unit3(fore), 26));
  const hand = add3(wrist, mul3(unit3(fore), 7.5));
  const R = {
    shoulderR: frontOf(s),
    elbowR: frontOf(elbow),
    wristR: frontOf(wrist),
    handR: frontOf(hand),
    hipR: [-9, PELVIS[1]] as V,
    kneeR: [-10.5, KNEE_R[1]] as V,
    ankleR: [-11, 7] as V,
    toeR: [-13, 2] as V,
  };
  return front(
    {
      head: [0, LEAN.head[1]],
      neck: [0, LEAN.neck[1]],
      thorax: [0, LEAN.thorax[1]],
      lumbar: [0, LEAN.lumbar[1]],
      pelvis: [0, PELVIS[1]],
      ...R,
      shoulderL: mirror(R.shoulderR),
      elbowL: mirror(R.elbowR),
      wristL: mirror(R.wristR),
      handL: mirror(R.handR),
      hipL: mirror(R.hipR),
      kneeL: [10.5, KNEE_L[1]],
      ankleL: [11, ANKLE_L[1]],
      toeL: [13, 2],
    },
    { note },
  );
}
const flareWrong = frontPose([-0.62, 0.76, 0.2], [0.5, -0.45, -0.74], 'Elbows pointing out to the sides, wide apart.');
const flareRight = frontPose([0.12, 0.9, 0.42], [0.08, -0.5, -0.86], 'Elbows pointing forward, about shoulder-width apart.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'arching-back-wrong': archWrong,
  'arching-back-right': archRight,
  'elbows-flaring-wrong': flareWrong,
  'elbows-flaring-right': flareRight,
});
