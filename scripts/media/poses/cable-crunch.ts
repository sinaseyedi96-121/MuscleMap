import type { Pose, Prop } from '../../../src/schema/pose';
import { LEN, add, ik, mul, side, sub, trunk, unit, up, type V } from '../fk';

/*
 * Kneeling cable crunch with a rope from a high pulley, side view, facing the machine.
 * Knees on the floor, shins and insteps flat behind them. Hips above or just behind the knees.
 * Hands hold the rope ends beside the head; they are placed in the upper-trunk frame so they ride
 * with the head as the spine curls. Arms in 2D with projected lengths (elbows a little wider than
 * the wrists): upper arm 32.9, forearm 25.
 */
const KNEE: V = [0, 6];
const ANKLE: V = [-42.95, 8];
const TOE: V = [-61.95, 3];
const PULLEY: V = [84, 200];
const UPPER = 32.9;
const FORE = 25;

const props: Prop[] = [
  { type: 'frame', from: [90, 0], to: [90, 212], width: 5 },
  { type: 'frame', from: [90, 208], to: [PULLEY[0], 208], width: 3 },
  { type: 'stack', at: [94, 0], h: 44 },
  { type: 'cable', from: { mid: ['wristR', 'handR'] }, to: PULLEY, handle: 'rope' },
];

interface Spec {
  /** Thigh tilt from vertical (negative = hips behind the knees). */
  thigh: number;
  lean: [number, number, number];
  /** Head angle relative to the upper trunk (+ = chin toward the chest). */
  nod: number;
  /** Wrist in the upper-trunk frame from the neck: [forward, toward the head]. */
  grip: V;
}

function pose(s: Spec, note: string): Pose {
  const hip = add(KNEE, mul(up(s.thigh), LEN.thigh));
  const t = trunk(hip, s.lean, s.lean[2] + s.nod);
  const u = up(s.lean[2]);
  const f: V = [u[1], -u[0]];
  const wrist = add(t.neck, add(mul(f, s.grip[0]), mul(u, s.grip[1])));
  const elbow = ik(t.shoulder, wrist, UPPER, FORE, -1);
  const hand = add(wrist, mul(unit(sub(wrist, elbow)), LEN.hand));
  return side(
    {
      head: t.head,
      neck: t.neck,
      thorax: t.thorax,
      lumbar: t.lumbar,
      pelvis: t.pelvis,
      shoulderR: t.shoulder,
      elbowR: elbow,
      wristR: wrist,
      handR: hand,
      hipR: t.pelvis,
      kneeR: KNEE,
      ankleR: ANKLE,
      toeR: TOE,
    },
    { note, props },
  );
}

const BESIDE_HEAD: V = [10, 14];
const TOP: Spec = { thigh: -8, lean: [10, 14, 16], nod: 6, grip: BESIDE_HEAD };
const CURLED: Spec = { thigh: -8, lean: [10, 44, 76], nod: 12, grip: BESIDE_HEAD };

const start = pose(TOP, 'Start: kneeling, hips over the knees, rope ends held beside the head, back straight.');
const end = pose(CURLED, 'Bottom: ribs curled toward the pelvis, elbows toward the thighs, hips still.');

const yankWrong = pose(
  { thigh: -8, lean: [10, 24, 38], nod: 52, grip: [19, -22] },
  'Hands pulled down in front of the chest, chin jammed into the chest, spine barely curled.',
);
const yankRight = pose(CURLED, 'Hands fixed beside the head, chin a fist away from the chest, ribs curled down.');

const hingeWrong = pose(
  { thigh: -34, lean: [58, 60, 61], nod: 6, grip: BESIDE_HEAD },
  'Spine straight, torso tipped forward from the hips, hips sitting back toward the heels.',
);
const hingeRight = pose(CURLED, 'Hips still over the knees, spine curling down.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'neck-yanking-wrong': yankWrong,
  'neck-yanking-right': yankRight,
  'hips-hinging-wrong': hingeWrong,
  'hips-hinging-right': hingeRight,
});
