import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add, armAngles, front, ik, mul, side, trunk, type Trunk, type V } from '../fk';

/*
 * Walking lunge, side view facing right, one stride: near (right) leg in front with the foot flat, far (left)
 * leg behind on the ball of the foot, heel up. The animation lowers from the top of the lunge to the bottom
 * (back knee just above the floor); the back toes stay planted and the back foot pivots on them.
 * Dumbbells hang at the sides with a neutral grip (near one in profile). All left joints are given; the far
 * arm copies the near one 2.5 cm further back.
 */
const DEG = Math.PI / 180;
const ANKLE: V = [0, 7];
const TOE: V = [19, 3];
const TOE_L: V = [-71, 3];
const FAR: V = [-2.5, 0];
const DB: Prop = { type: 'dumbbell', at: { mid: ['wristR', 'handR'] }, orientation: 'side' };

/** Back ankle with the foot pivoted `deg` up from the floor on its planted toes. */
const backAnkle = (deg: number): V => add(TOE_L, mul([-Math.cos(deg * DEG), Math.sin(deg * DEG)], 19.4));

function pose(hip: V, footDeg: number, t: Trunk, note: string, marks: Mark[] = []): Pose {
  const a = armAngles(t.shoulder, 2, 4);
  const hipL = add(hip, FAR);
  const ankleL = backAnkle(footDeg);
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
      hipR: hip,
      kneeR: ik(hip, ANKLE, 44, 43, 1),
      ankleR: ANKLE,
      toeR: TOE,
      shoulderL: add(t.shoulder, FAR),
      elbowL: add(a.elbow, FAR),
      wristL: add(a.wrist, FAR),
      handL: add(a.hand, FAR),
      hipL,
      kneeL: ik(hipL, ankleL, 44, 43, 1),
      ankleL,
      toeL: TOE_L,
    },
    { note, props: [DB], marks },
  );
}

const TOP_HIP: V = [-31, 86];
const BOTTOM_HIP: V = [-32.4, 55.3];
const TALL = (hip: V): Trunk => trunk(hip, [3, 6, 2], 4, [0, -5]);

const start = pose(TOP_HIP, 45, TALL(TOP_HIP), 'Top of the lunge: long step, front foot flat, back heel up, torso tall.');
const end = pose(BOTTOM_HIP, 48, TALL(BOTTOM_HIP), 'Bottom: front thigh about parallel, back knee just above the floor.');

// Back knee slamming: the whole body drops until the back knee hits the floor.
const SLAM_HIP: V = [-32.4, 48.3];
const slamWrong = pose(SLAM_HIP, 46, TALL(SLAM_HIP), 'Bottom: back knee (far, left leg) hitting the floor hard.', [
  { type: 'arrow', from: { joint: 'kneeL', dx: -4, dy: 30 }, to: { joint: 'kneeL', dx: -4, dy: 14 } },
]);
const slamRight = pose(BOTTOM_HIP, 48, TALL(BOTTOM_HIP), 'Bottom: back knee lowered under control to just above the floor.');

// ---- front view at the bottom: front (right) knee caving in vs over the toes. Back leg goes back behind.
const B = TALL(BOTTOM_HIP);
const HIP_Y = BOTTOM_HIP[1];
const FRONT_KNEE_Y = ik(BOTTOM_HIP, ANKLE, 44, 43, 1)[1];
const BACK_KNEE_Y = ik(add(BOTTOM_HIP, FAR), backAnkle(48), 44, 43, 1)[1];
function frontPose(kneeX: number, note: string, marks: Mark[]): Pose {
  const sh: V = [-18.8, B.shoulder[1]];
  const elbow: V = [-21.5, sh[1] - 32.8];
  const wrist: V = [-22.5, elbow[1] - 26];
  const hand: V = [-22.5, wrist[1] - 8];
  return front(
    {
      head: [0, B.head[1]],
      neck: [0, B.neck[1]],
      thorax: [0, B.thorax[1]],
      lumbar: [0, B.lumbar[1]],
      pelvis: [0, HIP_Y],
      shoulderR: sh,
      elbowR: elbow,
      wristR: wrist,
      handR: hand,
      shoulderL: [-sh[0], sh[1]],
      elbowL: [-elbow[0], elbow[1]],
      wristL: [-wrist[0], wrist[1]],
      handL: [-hand[0], hand[1]],
      hipR: [-9, HIP_Y],
      kneeR: [kneeX, FRONT_KNEE_Y],
      ankleR: [-11, 7],
      toeR: [-15, 2],
      hipL: [9, HIP_Y],
      kneeL: [11, BACK_KNEE_Y],
      ankleL: [12, backAnkle(48)[1]],
      toeL: [12, 4],
    },
    {
      note,
      props: [
        { type: 'dumbbell', at: { mid: ['wristR', 'handR'] } },
        { type: 'dumbbell', at: { mid: ['wristL', 'handL'] } },
      ],
      marks,
    },
  );
}
const caveWrong = frontPose(1, 'Bottom: front knee collapsing inward past the foot.', [
  { type: 'arrow', from: { joint: 'kneeR', dx: -22 }, to: { joint: 'kneeR', dx: -7 } },
]);
const caveRight = frontPose(-14, 'Bottom: front knee in line with the toes.', []);

/** The back foot points at the viewer and down from a raised heel: its front-view drop is longer than the 10 cm stub. */
export const stretch = ['knee-caving-wrong:ankleL-toeL', 'knee-caving-right:ankleL-toeL'];

export default (): Record<string, Pose> => ({
  start,
  end,
  'knee-caving-wrong': caveWrong,
  'knee-caving-right': caveRight,
  'back-knee-slamming-wrong': slamWrong,
  'back-knee-slamming-right': slamRight,
});
