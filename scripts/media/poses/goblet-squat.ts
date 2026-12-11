import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add, add3, arm3, front, frontOf, mirror, mix, mul, mul3, side, sideOf, sub, trunk, unit, unit3, up, type Trunk, type V, type V3 } from '../fk';

/*
 * Goblet squat: one dumbbell held vertically against the chest, both hands cupping the top end, elbows
 * pointing down. The trunk lean of each pose is solved so the whole-body centre of mass (75 kg lifter plus a
 * 20 kg dumbbell, Winter's segment fractions) sits over the mid-foot. Arms are placed in 3D (x = front view's
 * x with the figure's right side negative, y up, z = side view's x). The dumbbell stays vertical throughout.
 */
const ANKLE: V = [0, 7];
const TOE: V = [19, 3];
const MIDFOOT = 6;
const BODY = 75;
const DB_KG = 20;
/** Near hand relative to the dumbbell centre: beside the top plate, slightly behind its centre. */
const HAND_OFF: V = [-1, 6];
const HAND_DIR: V3 = unit3([0, 0.9, 0.45]);
const DB_SIDE: Prop = { type: 'dumbbell', at: { joint: 'handR', dx: -HAND_OFF[0], dy: -HAND_OFF[1] }, orientation: 'side', angle: 90 };

interface Legs {
  ankle: V;
  toe: V;
  knee: V;
  hip: V;
}
function legs(shank: number, thigh: number): Legs {
  const knee = add(ANKLE, mul(up(shank), 43));
  return { ankle: ANKLE, toe: TOE, knee, hip: add(knee, mul(up(thigh), 44)) };
}

interface Hold {
  /** Dumbbell centre: `down` cm below the neck along the trunk, `out` cm in front of the spine line. */
  down: number;
  out: number;
}
const CHEST: Hold = { down: 12, out: 21 };

function dbCentre(t: Trunk, h: Hold): V {
  const u = unit(sub(t.neck, t.thorax));
  return add(t.neck, add(mul(u, -h.down), mul([u[1], -u[0]], h.out)));
}

/** 3D arm from the shoulder (front x ±18.8) to the hand at the dumbbell's top end; elbows down. */
function arm(t: Trunk, h: Hold) {
  const c = dbCentre(t, h);
  const hand: V3 = [-5, c[1] + HAND_OFF[1], c[0] + HAND_OFF[0]];
  const s: V3 = [-18.8, t.shoulder[1], t.shoulder[0]];
  const a = arm3(s, add3(hand, mul3(HAND_DIR, -8)), [0.15, -1, 0.25], HAND_DIR);
  return { s, c, ...a };
}

function comX(l: Legs, t: Trunk, h: Hold): number {
  const a = arm(t, h);
  const parts: [number, V][] = [
    [0.081, t.head],
    [0.497, mix(t.pelvis, t.neck, 0.5)],
    [0.056, mix(t.shoulder, sideOf(a.elbow), 0.436)],
    [0.032, mix(sideOf(a.elbow), sideOf(a.wrist), 0.43)],
    [0.012, sideOf(a.hand)],
    [0.2, mix(l.hip, l.knee, 0.433)],
    [0.093, mix(l.knee, l.ankle, 0.433)],
    [0.029, mix(l.ankle, l.toe, 0.5)],
  ];
  let m = DB_KG;
  let x = DB_KG * a.c[0];
  for (const [f, p] of parts) {
    m += f * BODY;
    x += f * BODY * p[0];
  }
  return x / m;
}

/** Trunk from the hip, leaned until the centre of mass is over the mid-foot; `bend` per segment, `head` relative. */
function balance(l: Legs, bend: [number, number, number], head: number, h: Hold = CHEST): Trunk {
  let lo = -30;
  let hi = 85;
  let t = trunk(l.hip, bend, head, [0, -5]);
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    t = trunk(l.hip, [m + bend[0], m + bend[1], m + bend[2]], m + head, [0, -5]);
    if (comX(l, t, h) < MIDFOOT) lo = m;
    else hi = m;
  }
  return t;
}

function sidePose(l: Legs, t: Trunk, note: string, h: Hold = CHEST): Pose {
  const a = arm(t, h);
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
    { note, props: [DB_SIDE] },
  );
}

const STAND = legs(5, 0);
const STAND_T = balance(STAND, [0, 3, 0], 0);
const BOTTOM = legs(38, -100);
const BOTTOM_T = balance(BOTTOM, [0, 2, 0], -14);

const start = sidePose(STAND, STAND_T, 'Standing tall, dumbbell held vertically against the chest, elbows down.');
const end = sidePose(BOTTOM, BOTTOM_T, 'Bottom: deep squat, chest up, elbows inside the knees, whole foot flat.');

// Chest dropping: trunk folded toward the thighs with the back rounded; the dumbbell sinks away from the chest.
const SLUMP: Hold = { down: 18, out: 24 };
const SLUMP_T = trunk(BOTTOM.hip, [36, 54, 68], 46, [3, -4]);
const dropWrong = sidePose(BOTTOM, SLUMP_T, 'Bottom: chest dropped toward the thighs, back rounded.', SLUMP);
const dropRight = sidePose(BOTTOM, BOTTOM_T, 'Bottom: chest up, neutral spine, weight held against the chest.');

// ---- front view, halfway up: knees caving in vs tracking over the toes.
const MID = legs(26, -58);
const MID_T = balance(MID, [0, 2, 0], -10);
function frontPose(kneeX: number, note: string, marks: Mark[]): Pose {
  const a = arm(MID_T, CHEST);
  const R = {
    shoulderR: frontOf(a.s),
    elbowR: frontOf(a.elbow),
    wristR: frontOf(a.wrist),
    handR: frontOf(a.hand),
    hipR: [-9, MID.hip[1]] as V,
    kneeR: [kneeX, MID.knee[1]] as V,
    ankleR: [-19, 7] as V,
    toeR: [-25, 2] as V,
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
    { note, props: [{ type: 'dumbbell', at: { mid: ['handR', 'handL'], dy: -HAND_OFF[1] }, orientation: 'side', angle: 90 }], marks },
  );
}
const caveWrong = frontPose(-10, 'Coming up, knees collapsing inward past the feet.', [
  { type: 'arrow', from: { joint: 'kneeR', dx: -22 }, to: { joint: 'kneeR', dx: -7 } },
  { type: 'arrow', from: { joint: 'kneeL', dx: 22 }, to: { joint: 'kneeL', dx: 7 } },
]);
const caveRight = frontPose(-24, 'Coming up, knees tracking in line with the toes.', []);

export default (): Record<string, Pose> => ({
  start,
  end,
  'knees-caving-wrong': caveWrong,
  'knees-caving-right': caveRight,
  'chest-dropping-wrong': dropWrong,
  'chest-dropping-right': dropRight,
});
