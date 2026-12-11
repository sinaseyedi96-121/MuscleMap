import type { Pose, Prop } from '../../../src/schema/pose';
import { HEAD_UPRIGHT, UPRIGHT, add, arm3, front, frontOf, ik, mirror, mirror3, rot, side, sideOf, sub, trunk, type Trunk, type V, type V3 } from '../fk';

/*
 * Pallof press: standing side-on to a cable at chest height, both hands on one handle, feet about
 * shoulder-width apart, knees soft. Arms are placed in 3D (x = front view's x with the figure's right
 * side negative, y up, z = side view's x) and projected.
 * Side view (animation, rib pair): the pulley is on the lifter's far side, so the cable runs straight away
 * from the viewer and only the handle shows. Front view (lean pair): the pulley is on the
 * figure's left (+x) and the cable pulls the hands toward it.
 */
const HAND_DIR: V3 = [0, 0.25, 1];
const POLE: V3 = [-0.5, -1, -0.15];
const PRESS = Math.sqrt(58.8 ** 2 - 16 ** 2 - 10 ** 2); // elbows just short of locked

function arms(sh: V3, pressed: boolean) {
  const wrist: V3 = pressed ? [-3, sh[1] - 10, sh[2] + PRESS] : [-3, sh[1] - 14, sh[2] + 16];
  return arm3(sh, wrist, POLE, HAND_DIR);
}

// ---- side view
const ANKLE: V = [0, 7];
const TOE: V = [19, 3];
// Seen end-on, the cable is a point: drawn as the pulley-and-handle knob in the fists.
const SIDE_PROPS: Prop[] = [{ type: 'cable', from: { mid: ['wristR', 'handR'] }, to: { mid: ['wristR', 'handR'], dx: -0.5 }, handle: 'single', layer: 'front' }];

function sidePose(t: Trunk, pressed: boolean, note: string): Pose {
  const a = arms([-19, t.shoulder[1], t.shoulder[0]], pressed);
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
      kneeR: ik(t.pelvis, ANKLE, 44, 43, 1),
      ankleR: ANKLE,
      toeR: TOE,
    },
    { note, props: SIDE_PROPS },
  );
}
const TALL = trunk([0, 91.5], UPRIGHT, HEAD_UPRIGHT);
const start = sidePose(TALL, false, 'Start: side-on to a chest-high cable (pulley on the far side), handle held against the middle of the chest.');
const end = sidePose(TALL, true, 'Pressed out: arms straight in front of the chest, torso square and still; hold here.');

const FLARED = trunk([7, 91], [6, -14, -18], 0);
const flareWrong = sidePose(FLARED, true, 'Ribs flared, lower back arched, hips pushed forward past the feet.');
const flareRight = sidePose(TALL, true, 'Ribs down, glutes tight, spine neutral, hips over the feet.');

// ---- front view, pulley on the figure's left
const FRONT_PROPS: Prop[] = [
  { type: 'frame', from: [122, 0], to: [122, 205], width: 5 },
  { type: 'stack', at: [126, 0], h: 44 },
  { type: 'cable', from: { mid: ['handR', 'handL'] }, to: [119, 132], handle: 'single' },
];
/** Upright torso with a side bend away from the pulley: `low` degrees at the lumbar joint, `high` more at the thorax. */
function frontPose(low: number, high: number, note: string): Pose {
  const S: V3 = [-19, 142.5, 1];
  const r = arms(S, true);
  const lumbar: V = [0, 106.5];
  const thorax0 = add(lumbar, rot([0, 17], low));
  const bend = (p: V): V => {
    const q = add(lumbar, rot(sub(p, lumbar), low));
    return add(thorax0, rot(sub(q, thorax0), high));
  };
  const R = {
    shoulderR: bend(frontOf(S)),
    elbowR: bend(frontOf(r.elbow)),
    wristR: bend(frontOf(r.wrist)),
    handR: bend(frontOf(r.hand)),
  };
  const L = {
    shoulderL: bend(frontOf(mirror3(S))),
    elbowL: bend(frontOf(mirror3(r.elbow))),
    wristL: bend(frontOf(mirror3(r.wrist))),
    handL: bend(frontOf(mirror3(r.hand))),
  };
  const legR = { hipR: [-9, 91.5] as V, kneeR: [-12, 49] as V, ankleR: [-14, 7] as V, toeR: [-16, 2] as V };
  return front(
    {
      head: bend([0, 164.5]),
      neck: bend([0, 146.5]),
      thorax: thorax0,
      lumbar,
      pelvis: [0, 91.5],
      ...R,
      ...L,
      ...legR,
      hipL: mirror(legR.hipR),
      kneeL: mirror(legR.kneeR),
      ankleL: mirror(legR.ankleR),
      toeL: mirror(legR.toeR),
    },
    { note, props: FRONT_PROPS },
  );
}
const leanWrong = frontPose(9, 7, 'Arms pressed out, torso bent sideways away from the cable, shoulders tilted.');
const leanRight = frontPose(0, 0, 'Arms pressed out, torso upright, hips and shoulders level.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'leaning-away-wrong': leanWrong,
  'leaning-away-right': leanRight,
  'ribs-flaring-wrong': flareWrong,
  'ribs-flaring-right': flareRight,
});
