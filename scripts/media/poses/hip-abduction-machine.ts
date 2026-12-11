import type { Pose, Prop } from '../../../src/schema/pose';
import { arm3, front, frontOf, ik, mirror, side, sideOf, trunk, type Trunk, type V } from '../fk';

/*
 * Hip abduction machine. Animation in front view: seated, back against the pad, thighs pointing at the
 * viewer, knees pushed out against pads on the outside of the knees; the footrests swing out with the legs.
 * Mistake pairs in side view (torso faults): seat top at y = 50, thighs about level, shins down to the
 * footrests, knee pad behind the near knee. Hands hold the handles at the sides of the seat, at waist height
 * (kept above the thighs so they do not read as pushing on the knees).
 */
const HIP: V = [0, 58];
const KNEE_Y = 56;
const ANKLE_Y = 14;

// ---- front view
const T = trunk(HIP, [-8, -4, -10], 0, [0, -5]);
function frontPose(kneeX: number, note: string): Pose {
  const s = T.shoulder;
  const a = arm3([-18.8, s[1], 0], [-24, 70, 4], [-0.3, 0, -1], [0, -1, 0.3]);
  const R = {
    shoulderR: [-18.8, s[1]] as V,
    elbowR: frontOf(a.elbow),
    wristR: frontOf(a.wrist),
    handR: frontOf(a.hand),
    hipR: [-9, HIP[1]] as V,
    kneeR: [kneeX, KNEE_Y] as V,
    ankleR: [kneeX + 2, ANKLE_Y] as V,
    toeR: [kneeX, ANKLE_Y - 6] as V,
  };
  const props: Prop[] = [
    { type: 'pad', from: [0, 50], to: [0, 128], thickness: 40 },
    { type: 'pad', from: [-26, 46], to: [26, 46], thickness: 8 },
    { type: 'frame', from: [0, 42], to: [0, 0], width: 6 },
  ];
  for (const k of ['kneeR', 'kneeL'] as const) {
    const sg = k === 'kneeR' ? -1 : 1;
    const ank = k === 'kneeR' ? 'ankleR' : 'ankleL';
    props.push(
      { type: 'frame', from: { joint: k, dx: 11 * sg, dy: -8 }, to: [6 * sg, 30], width: 4 },
      { type: 'pad', from: { joint: k, dx: 11 * sg, dy: 9 }, to: { joint: k, dx: 11 * sg, dy: -9 }, thickness: 7 },
      { type: 'frame', from: { joint: ank, dx: -7, dy: -8 }, to: { joint: ank, dx: 7, dy: -8 }, width: 4 },
    );
  }
  props.push({ type: 'bar', at: { joint: 'handR' }, layer: 'front' }, { type: 'bar', at: { joint: 'handL' }, layer: 'front' });
  return front(
    {
      head: [0, T.head[1]],
      neck: [0, T.neck[1]],
      thorax: [0, T.thorax[1]],
      lumbar: [0, T.lumbar[1]],
      pelvis: [0, HIP[1]],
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
    { note, props },
  );
}
const start = frontPose(-9, 'Start: seated tall, back on the pad, knees together against the pads.');
const end = frontPose(-34, 'End: knees pushed out to the sides as far as is comfortable, torso still.');

// ---- side view mistake pairs
const SIDE_PROPS: Prop[] = [
  { type: 'pad', from: [-20, 48], to: [-31, 120], thickness: 8 },
  { type: 'pad', from: [-22, 46], to: [34, 46], thickness: 8 },
  { type: 'frame', from: [4, 42], to: [4, 0], width: 5 },
  { type: 'pad', from: [44, 66], to: [44, 46], thickness: 16 },
  { type: 'frame', from: [36, 6], to: [62, 6], width: 4 },
];
function sidePose(t: Trunk, note: string): Pose {
  const s = t.shoulder;
  const a = arm3([-18.8, s[1], s[0]], [-24, 70, 4], [-0.3, 0, -1], [0, -1, 0.3]);
  const hip = t.pelvis;
  const ankle: V = [45, ANKLE_Y];
  return side(
    {
      head: t.head,
      neck: t.neck,
      thorax: t.thorax,
      lumbar: t.lumbar,
      pelvis: t.pelvis,
      shoulderR: s,
      elbowR: sideOf(a.elbow),
      wristR: sideOf(a.wrist),
      handR: sideOf(a.hand),
      hipR: hip,
      kneeR: ik(hip, ankle, 44, 43, 1),
      ankleR: ankle,
      toeR: [64, 10],
    },
    { note, props: [...SIDE_PROPS, { type: 'bar', at: { joint: 'handR' }, layer: 'front' }] },
  );
}
const rockWrong = sidePose(trunk(HIP, [14, -22, -34], -48, [0, -5]), 'Torso thrown back, lower back arched off the pad, head back.');
const rockRight = sidePose(T, 'Back supported against the pad, torso still; only the legs move.');
const slumpWrong = sidePose(trunk([6, 56], [-40, -16, 4], 16, [2, -4]), 'Pelvis tucked under, lower back rounded.');
const slumpRight = sidePose(T, 'Sitting tall with a natural curve in the lower back.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'rocking-wrong': rockWrong,
  'rocking-right': rockRight,
  'slumped-wrong': slumpWrong,
  'slumped-right': slumpRight,
});
