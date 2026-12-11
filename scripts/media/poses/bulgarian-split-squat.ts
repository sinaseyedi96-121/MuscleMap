import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add, armAngles, benchSide, front, ik, mul, side, trunk, up, type Trunk, type V } from '../fk';

/*
 * Bulgarian split squat, side view facing right. Near (right) leg in front, foot flat; far (left) leg
 * behind with the top of the foot on a bench (sole up, toes pointing back). Dumbbells hang at the sides
 * with a neutral grip, so the near one is seen in profile. All left joints are given; the far arm copies
 * the near one 2.5 cm further back. The hips go straight down between the feet.
 */
const ANKLE: V = [0, 7];
const TOE: V = [19, 3];
const ANKLE_L: V = [-74, 48.5];
const TOE_L: V = [-93, 45.5];
const FAR: V = [-2.5, 0];
const BENCH = benchSide(-124, -72, 44);
const DB: Prop = { type: 'dumbbell', at: { mid: ['wristR', 'handR'] }, orientation: 'side' };

interface Front {
  ankle: V;
  toe: V;
  knee: V;
  hip: V;
}
/** Front leg from the floor up: shank and thigh angles from vertical (+ = top of the segment forward). */
function frontLeg(shank: number, thigh: number, ankle: V = ANKLE, toe: V = TOE): Front {
  const knee = add(ankle, mul(up(shank), 43));
  return { ankle, toe, knee, hip: add(knee, mul(up(thigh), 44)) };
}

function pose(l: Front, t: Trunk, note: string, arm: [number, number] = [3, 4]): Pose {
  const a = armAngles(t.shoulder, arm[0], arm[1]);
  const hipL = add(l.hip, FAR);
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
      hipR: l.hip,
      kneeR: l.knee,
      ankleR: l.ankle,
      toeR: l.toe,
      shoulderL: add(t.shoulder, FAR),
      elbowL: add(a.elbow, FAR),
      wristL: add(a.wrist, FAR),
      handL: add(a.hand, FAR),
      hipL,
      kneeL: ik(hipL, ANKLE_L, 44, 43, 1),
      ankleL: ANKLE_L,
      toeL: TOE_L,
    },
    { note, props: [...BENCH, DB] },
  );
}

const TOP = frontLeg(6, -14);
const TOP_T = trunk(TOP.hip, [4, 7, 3], 4, [0, -5]);
const BOTTOM = frontLeg(25, -88);
const BOTTOM_T = trunk(BOTTOM.hip, [12, 14, 10], 6, [0, -5]);

const start = pose(TOP, TOP_T, 'Top: standing tall on the front (near) leg, back foot on the bench, dumbbells at the sides.');
const end = pose(BOTTOM, BOTTOM_T, 'Bottom: front thigh about parallel, back knee just above the floor, torso slightly forward.');

// Front heel lifting: foot rolled 20° onto the ball, knee shoved forward, hips forward.
const HEEL = frontLeg(42, -88, [2.5, 13.3], TOE);
const HEEL_T = trunk(HEEL.hip, [6, 8, 6], 2, [0, -5]);
const heelWrong = pose(HEEL, HEEL_T, 'Bottom: front heel off the floor, weight on the ball of the foot.');
const heelRight = pose(BOTTOM, BOTTOM_T, 'Bottom: whole front foot flat, weight through mid-foot and heel.');

// ---- front view at the bottom: front (right) knee caving in vs over the toes. Back foot on the bench behind.
const HIP_Y = BOTTOM.hip[1];
function frontPose(kneeX: number, note: string, marks: Mark[]): Pose {
  const t = BOTTOM_T;
  const sh: V = [-18.8, t.shoulder[1]];
  const elbow: V = [-21.5, sh[1] - 32.8];
  const wrist: V = [-22.5, elbow[1] - 26];
  const hand: V = [-22.5, wrist[1] - 8];
  return front(
    {
      head: [0, t.head[1]],
      neck: [0, t.neck[1]],
      thorax: [0, t.thorax[1]],
      lumbar: [0, t.lumbar[1]],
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
      kneeR: [kneeX, BOTTOM.knee[1]],
      ankleR: [-11, 7],
      toeR: [-15, 2],
      hipL: [9, HIP_Y],
      kneeL: [11, 15],
      ankleL: [12, ANKLE_L[1]],
      toeL: [12, TOE_L[1] - 1],
    },
    {
      note,
      props: [
        { type: 'frame', from: [1, 40], to: [1, 0], width: 3, layer: 'back' },
        { type: 'frame', from: [23, 40], to: [23, 0], width: 3, layer: 'back' },
        { type: 'pad', from: [-3, 40], to: [27, 40], thickness: 8, layer: 'back' },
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

export default (): Record<string, Pose> => ({
  start,
  end,
  'knee-caving-wrong': caveWrong,
  'knee-caving-right': caveRight,
  'front-heel-lifting-wrong': heelWrong,
  'front-heel-lifting-right': heelRight,
});
