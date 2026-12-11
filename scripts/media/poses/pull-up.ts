import type { Pose, Prop } from '../../../src/schema/pose';
import { arm3, front, frontOf, legAngles, mirror, side, sideOf, trunkAt, type V, type V3 } from '../fk';

/*
 * Overhand pull-up, hands a little wider than the shoulders. Bar at y = 225, no floor (hanging).
 * Arms are placed in 3D (x = front view's x, figure's right negative; y up; z forward) and projected,
 * so the front-view animation and the side-view mistakes agree. The bar is at z = 0; at the top the
 * shoulders sit 15 cm behind it, so the bar passes in front of the throat.
 * The upper arm turns about 160° on screen (overhead → down at the side), so there is a mid keyframe.
 */
const BAR = 225;
const W3: V3 = [-30, BAR - 3.5, 0]; // right wrist under the bar
const HAND_UP: V3 = [0, 6.5, 3.5]; // knuckles over the front of the bar
const POLE: V3 = [-1, -0.5, 0.45]; // elbows out to the sides and a little forward

interface Hang {
  /** Right shoulder height below the bar and its z (negative = behind the bar). */
  drop: number;
  z: number;
  /** How far the neck sits above the shoulders in the front view: 1 = shrugged up (dead hang), 4.5 = pulled down. */
  neckAbove: number;
}
const HANG: Hang = { drop: 61.3, z: 0, neckAbove: 1.5 }; // arm straight: 3.5 + sqrt(58.9² - 11²)
const HALF: Hang = { drop: 36, z: -9, neckAbove: 3.5 };
const TOP: Hang = { drop: 14, z: -15, neckAbove: 4.5 };

function armOf(h: Hang) {
  const s: V3 = [-19, BAR - h.drop, h.z];
  const a = arm3(s, W3, POLE, HAND_UP);
  return { s, ...a };
}

// ---- front view (animation)
function frontHang(h: Hang, note: string): Pose {
  const a = armOf(h);
  const n = a.s[1] + h.neckAbove;
  const pelvisY = n - 55;
  const R = {
    shoulderR: frontOf(a.s),
    elbowR: frontOf(a.elbow),
    wristR: frontOf(a.wrist),
    handR: frontOf(a.hand),
    hipR: [-9, pelvisY] as V,
    kneeR: [-9, pelvisY - 44] as V,
    ankleR: [-9.5, pelvisY - 87] as V,
    toeR: [-10, pelvisY - 96.5] as V, // feet relaxed, pointing down
  };
  return front(
    {
      head: [0, n + 18],
      neck: [0, n],
      thorax: [0, n - 23],
      lumbar: [0, n - 40],
      pelvis: [0, pelvisY],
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
    { note, floor: false, props: [{ type: 'frame', from: [-62, BAR], to: [62, BAR], width: 3.5 }] },
  );
}
const start = frontHang(HANG, 'Start: hanging with straight arms, hands a little wider than the shoulders.');
const mid = frontHang(HALF, 'Halfway: elbows driving down and out to the sides.');
const end = frontHang(TOP, 'Top: chin at the bar, elbows down by the sides, shoulders pulled down.');

// ---- side view (mistakes). The bar is seen end-on.
// Bar end-on, held by a beam that runs back to the station's upright behind the lifter.
const sideBar: Prop[] = [
  { type: 'frame', from: [-52, BAR], to: [2, BAR], width: 3.5 },
  { type: 'frame', from: [-52, BAR + 1.75], to: [-52, 12], width: 4 },
  { type: 'bar', at: [0, BAR], layer: 'front' },
];
function sideHang(h: Hang, lean: [number, number, number], head: number, sh: V, legs: [number, number, number], note: string): Pose {
  const a = armOf(h);
  const t = trunkAt(sideOf(a.s), lean, head, sh);
  const leg = legAngles(t.pelvis, ...legs);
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
      kneeR: leg.knee,
      ankleR: leg.ankle,
      toeR: leg.toe,
    },
    { note, floor: false, props: sideBar },
  );
}
const STILL_LEGS: [number, number, number] = [7, 4, 55];
const swingWrong = sideHang(HALF, [28, -18, -14], -6, [1, -5], [45, 15, 70], 'Halfway up: legs kicked forward, lower back arched, body swinging.');
const swingRight = sideHang(HALF, [-4, -2, 2], 2, [0, -5], STILL_LEGS, 'Halfway up: body still and slightly hollow, legs together under the hips.');

const craneWrong = sideHang(
  { drop: 22, z: -12, neckAbove: 4.5 },
  [-4, -2, 34],
  40,
  [-1, -5],
  STILL_LEGS,
  'Top: head pushed forward and up, chin jutting over the bar, chest far from it.',
);
const craneRight = sideHang(TOP, [-10, -12, -6], 0, [0, -5], STILL_LEGS, 'Top: neck long, chest pulled up toward the bar.');

export default (): Record<string, Pose> => ({
  start,
  mid,
  end,
  'swinging-wrong': swingWrong,
  'swinging-right': swingRight,
  'neck-craning-wrong': craneWrong,
  'neck-craning-right': craneRight,
});
