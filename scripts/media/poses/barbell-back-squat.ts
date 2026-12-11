import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add, arm3, front, frontOf, mirror, mul, side, sideOf, sub, trunk, unit, up, type Trunk, type V, type V3 } from '../fk';

/*
 * High-bar back squat. The bar rests on the upper back (traps), about 8 cm behind the spine line at neck
 * level; hands just outside the shoulders, elbows down and back. The trunk lean of every pose is solved so
 * the bar sits over the mid-foot (x ≈ 6), except where the fault moves it. Arms are placed in 3D
 * (x = front view's x with the figure's right side negative, y up, z = side view's x).
 */
const ANKLE: V = [0, 7];
const TOE: V = [19, 3];
const MIDFOOT = 6;
const GRIP_X = -40;
// Side view: plate drawn behind the lifter so the head and the whole back stay visible.
const BAR: Prop = { type: 'barbell', at: { mid: ['wristR', 'handR'] }, plates: 'large', layer: 'back' };

interface Legs {
  ankle: V;
  toe: V;
  knee: V;
  hip: V;
}
/** Legs from the floor up: shank and thigh angles from vertical (+ = top of the segment forward). */
function legs(shank: number, thigh: number, ankle: V = ANKLE, toe: V = TOE): Legs {
  const knee = add(ankle, mul(up(shank), 43));
  return { ankle, toe, knee, hip: add(knee, mul(up(thigh), 44)) };
}

/** Bar on the traps: 8 cm behind the spine line, 1 cm below the neck joint. */
function barOf(t: Trunk): V {
  const u = unit(sub(t.neck, t.thorax));
  return add(t.neck, add(mul([-u[1], u[0]], 8), mul(u, -1)));
}

/** Trunk from the hip whose bar sits over `barX`; `bend` is added per segment (rounding), `head` relative. */
function solveTrunk(hip: V, bend: [number, number, number], head: number, barX = MIDFOOT): Trunk {
  let lo = -20;
  let hi = 80;
  let t = trunk(hip, bend, head, [0, -5]);
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    t = trunk(hip, [m + bend[0], m + bend[1], m + bend[2]], m + head, [0, -5]);
    if (barOf(t)[0] < barX) lo = m;
    else hi = m;
  }
  return t;
}

/** Arm in 3D: shoulder (front x ±18.8) to a wrist just under the bar, elbow down and back along the trunk. */
function arm(t: Trunk) {
  const bar = barOf(t);
  const u = unit(sub(t.neck, t.thorax));
  const pole: V3 = [-0.3, -u[1] + 0.5 * u[0], -u[0] - 0.5 * u[1]];
  const s: V3 = [-18.8, t.shoulder[1], t.shoulder[0]];
  return { s, ...arm3(s, [GRIP_X, bar[1] - 4, bar[0]], pole, [0, 1, 0]) };
}

function sidePose(l: Legs, t: Trunk, note: string): Pose {
  const a = arm(t);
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
      hipR: l.hip,
      kneeR: l.knee,
      ankleR: l.ankle,
      toeR: l.toe,
    },
    { note, props: [BAR] },
  );
}

const STAND = legs(5, 0);
const STAND_T = solveTrunk(STAND.hip, [0, 3, 0], 2);
const BOTTOM = legs(34, -82);
const BOTTOM_T = solveTrunk(BOTTOM.hip, [0, 2, 2], -12);

const start = sidePose(STAND, STAND_T, 'Standing tall, bar on the upper back over the middle of the foot.');
const end = sidePose(BOTTOM, BOTTOM_T, 'Bottom: hip crease about level with the knees, chest up, whole foot flat.');

// Rounded back: pelvis tucked under, lower back rounded, chest dropping; the bar drifts toward the toes.
const ROUND_T = solveTrunk(BOTTOM.hip, [-16, 12, 26], 18, 12);
const roundWrong = sidePose(BOTTOM, ROUND_T, 'Bottom: lower back clearly rounded, chest dropping.');
const roundRight = sidePose(BOTTOM, BOTTOM_T, 'Bottom: neutral spine, chest up, at a depth you can control.');

// Heels lifting: foot rolled 20° onto the ball, knees shoved forward, weight (bar) over the toes.
const HEEL = legs(45, -80, [2.5, 13.3], TOE);
const HEEL_T = solveTrunk(HEEL.hip, [0, 2, 2], -12, 13);
const heelWrong = sidePose(HEEL, HEEL_T, 'Bottom: heels off the floor, weight on the toes.');
const heelRight = sidePose(BOTTOM, BOTTOM_T, 'Bottom: whole foot flat, weight over mid-foot, knees past the toes.');

// ---- front view, halfway up from the bottom: knees caving in vs tracking over the toes.
const MID = legs(24, -56);
const MID_T = solveTrunk(MID.hip, [0, 2, 2], -10);
function frontPose(kneeX: number, note: string, marks: Mark[]): Pose {
  const a = arm(MID_T);
  const R = {
    shoulderR: frontOf(a.s),
    elbowR: frontOf(a.elbow),
    wristR: frontOf(a.wrist),
    handR: frontOf(a.hand),
    hipR: [-9, MID.hip[1]] as V,
    kneeR: [kneeX, MID.knee[1]] as V,
    ankleR: [-20, 7] as V,
    toeR: [-27, 2] as V,
  };
  return front(
    {
      head: [0, MID_T.head[1]],
      neck: [0, MID_T.neck[1]],
      thorax: [0, MID_T.thorax[1]],
      lumbar: [0, MID_T.lumbar[1]],
      pelvis: [0, MID.hip[1]],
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
    { note, props: [{ type: 'barbell', at: { mid: ['wristR', 'wristL'], dy: 4 }, plates: 'large', length: 170, layer: 'back' }], marks },
  );
}
const caveWrong = frontPose(-11, 'Coming up from the bottom, knees collapsing inward past the feet.', [
  { type: 'arrow', from: { joint: 'kneeR', dx: -22 }, to: { joint: 'kneeR', dx: -7 } },
  { type: 'arrow', from: { joint: 'kneeL', dx: 22 }, to: { joint: 'kneeL', dx: 7 } },
]);
const caveRight = frontPose(-26, 'Coming up, knees tracking in line with the toes.', []);

export default (): Record<string, Pose> => ({
  start,
  end,
  'knees-caving-wrong': caveWrong,
  'knees-caving-right': caveRight,
  'rounded-back-wrong': roundWrong,
  'rounded-back-right': roundRight,
  'heels-lifting-wrong': heelWrong,
  'heels-lifting-right': heelRight,
});
