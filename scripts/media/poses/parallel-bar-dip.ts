import type { Pose, Prop } from '../../../src/schema/pose';
import { add, arm3, front, frontOf, ik, legAngles, mirror, mirror3, side, trunkAt, type Trunk, type V, type V3 } from '../fk';

/*
 * Parallel-bar dip, chest-dip style: slight forward lean at the top, about 28° at the bottom, knees bent with
 * the feet behind. Wrists rest on top of the bars (bar centre y = 120). No floor: the lifter is supported.
 * Side view: the near bar runs along x and is drawn in front of the body.
 */
const WRIST: V = [0, 124];
const HAND: V = [7.4, 123]; // knuckles forward along the bar (neutral grip)
const sideBar: Prop = { type: 'frame', from: [-34, 120], to: [40, 120], width: 4.5, layer: 'front' };

/** Elbow from the forearm's backward tilt (degrees from vertical) and the inside elbow angle. */
function elbowShoulder(tilt: number, inside: number): { elbow: V; shoulder: V } {
  const elbow = add(WRIST, [-26 * Math.sin((tilt * Math.PI) / 180), 26 * Math.cos((tilt * Math.PI) / 180)]);
  const a = ((-90 + tilt + inside) * Math.PI) / 180; // elbow→shoulder direction, from +x
  return { elbow, shoulder: add(elbow, [33 * Math.cos(a), 33 * Math.sin(a)]) };
}

function sidePose(t: Trunk, elbow: V, thigh: number, note: string): Pose {
  const knee = 76; // knee bend, feet behind
  const leg = legAngles(t.pelvis, thigh, thigh - knee, thigh - knee + 50);
  return side(
    {
      head: t.head,
      neck: t.neck,
      thorax: t.thorax,
      lumbar: t.lumbar,
      pelvis: t.pelvis,
      shoulderR: t.shoulder,
      elbowR: elbow,
      wristR: WRIST,
      handR: HAND,
      hipR: t.pelvis,
      kneeR: leg.knee,
      ankleR: leg.ankle,
      toeR: leg.toe,
    },
    { note, floor: false, props: [sideBar] },
  );
}

// Top: arms straight, shoulder just ahead of the hands.
const TOP_SHOULDER: V = [3, 124 + Math.sqrt(59 * 59 - 9 - 30.25)];
const topTrunk = trunkAt(TOP_SHOULDER, [6, 8, 6], 8, [0, -5.5]);
const topElbow = ik(TOP_SHOULDER, WRIST, 33, 26, -1);
const start = sidePose(topTrunk, topElbow, 4, 'Top: arms straight, shoulders down, body leaning slightly forward, knees bent.');

// Bottom: forearm tilted 10° back, elbow at 90°, upper arm about parallel to the floor.
const bottom = elbowShoulder(10, 90);
const bottomTrunk = trunkAt(bottom.shoulder, [24, 30, 28], 24, [0, -5.5]);
const end = sidePose(bottomTrunk, bottom.elbow, -10, 'Bottom: upper arms about parallel to the floor, chest up, torso leaning forward.');

// Too deep: elbow folded to 50°, shoulders far below the elbows and rolled forward, upper back rounded.
const deep = elbowShoulder(15, 50);
const deepTrunk = trunkAt(deep.shoulder, [30, 48, 62], 58, [5, -3]);
const tooDeepWrong = sidePose(deepTrunk, deep.elbow, -14, 'Bottom: shoulders far below the elbows, upper arms pointing steeply up, shoulders rolled forward.');
const tooDeepRight = sidePose(bottomTrunk, bottom.elbow, -10, 'Bottom: upper arms about parallel to the floor, chest up, shoulders back.');

// ---- front view, top position: shoulders pressed down vs shrugged up to the ears. Arms stay locked on the bars,
// so a shrug drops the whole body between the shoulders.
const S3: V3 = [-19, TOP_SHOULDER[1], 3];
const W3: V3 = [-24.5, 124, 0];
const fArm = arm3(S3, W3, [0, 0, -1]);
// Bars seen end-on with the station's posts below them.
const BARS: Prop[] = [
  { type: 'frame', from: [-24.5, 120], to: [-24.5, 62], width: 4 },
  { type: 'frame', from: [24.5, 120], to: [24.5, 62], width: 4 },
  { type: 'bar', at: [-24.5, 120], layer: 'front' },
  { type: 'bar', at: [24.5, 120], layer: 'front' },
];
function frontTop(neckAbove: number, note: string): Pose {
  const n = S3[1] + neckAbove;
  const pelvisY = n - 55;
  const kneeY = pelvisY - 43.8;
  const ankleY = kneeY - 43 * Math.cos((70 * Math.PI) / 180); // shank points back: short from the front
  const R = {
    shoulderR: frontOf(S3),
    elbowR: frontOf(fArm.elbow),
    wristR: frontOf(fArm.wrist),
    handR: add(frontOf(fArm.wrist), [1.5, -5]),
    hipR: [-9, pelvisY] as V,
    kneeR: [-9.5, kneeY] as V,
    ankleR: [-9.5, ankleY] as V,
    toeR: [-10, ankleY - 10] as V,
  };
  return front(
    {
      head: [0, n + 18],
      neck: [0, n],
      thorax: [0, n - 23],
      lumbar: [0, n - 40],
      pelvis: [0, pelvisY],
      ...R,
      shoulderL: frontOf(mirror3(S3)),
      elbowL: frontOf(mirror3(fArm.elbow)),
      wristL: frontOf(mirror3(fArm.wrist)),
      handL: mirror(R.handR),
      hipL: mirror(R.hipR),
      kneeL: mirror(R.kneeR),
      ankleL: mirror(R.ankleR),
      toeL: mirror(R.toeR),
    },
    { note, floor: false, props: BARS },
  );
}
const shruggedWrong = frontTop(-3, 'Top: shoulders hiked up next to the ears, neck looks short.');
const shruggedRight = frontTop(4.5, 'Top: shoulders pressed down away from the ears, long neck.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'too-deep-wrong': tooDeepWrong,
  'too-deep-right': tooDeepRight,
  'shoulders-shrugged-wrong': shruggedWrong,
  'shoulders-shrugged-right': shruggedRight,
});
