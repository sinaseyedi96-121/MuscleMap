import type { Pose, Prop } from '../../../src/schema/pose';
import { add, arm3, ik, mul, side, sideOf, trunk, type Trunk, type V } from '../fk';

/*
 * Seated calf raise machine, side view facing right. Hips on the seat, balls of the feet on the back edge of
 * the footplate (heels hanging off), shins about vertical. The knee pad lies across the lower thighs just
 * above the knees; it rides on the thigh through `along` points on the knee→hip bone, so it rises with the
 * knees. The foot tips up from its front end (no toe joint in the mannequin); knees by IK from the fixed hip.
 */
const DEG = Math.PI / 180;
const HIP: V = [-44, 58];
const TOE: V = [19, 15];
const FIXED: Prop[] = [
  { type: 'box', at: [12, 0], w: 30, h: 12 },
  { type: 'frame', from: [-50, 46], to: [-50, 0], width: 5 },
  { type: 'pad', from: [-72, 46], to: [-24, 46], thickness: 8 },
  { type: 'frame', from: [46, 0], to: [46, 44], width: 5 },
];
/** Knee pad between fractions t0..t1 along knee→hip, sitting on top of the thigh. */
function kneePad(t0: number, t1: number): Prop[] {
  const a = { along: ['kneeR', 'hipR'] as ['kneeR', 'hipR'], t: t0, off: -14 };
  const b = { along: ['kneeR', 'hipR'] as ['kneeR', 'hipR'], t: t1, off: -14 };
  return [
    { type: 'frame', from: a, to: [46, 44], width: 4 },
    { type: 'pad', from: a, to: b, thickness: 12, layer: 'front' },
  ];
}
const PAD_RIGHT = kneePad(0.08, 0.42);
const PAD_ON_CAPS = kneePad(-0.2, 0.14);

const ankleAt = (deg: number): V => {
  const a = Math.atan2(4, 19) / DEG + deg;
  return add(TOE, mul([-Math.cos(a * DEG), Math.sin(a * DEG)], 19.4));
};

function pose(t: Trunk, foot: number, pad: Prop[], note: string, hold = 0.3): Pose {
  const ankle = ankleAt(foot);
  const knee = ik(t.pelvis, ankle, 44, 43, 1);
  // Hands resting on top of the knee pad.
  const k2h = [t.pelvis[0] - knee[0], t.pelvis[1] - knee[1]];
  const len = Math.hypot(k2h[0], k2h[1]);
  const top: V = [knee[0] + k2h[0] * hold + (k2h[1] / len) * 19, knee[1] + k2h[1] * hold - (k2h[0] / len) * 19];
  const s = t.shoulder;
  const a = arm3([-18.8, s[1], s[0]], [-15, top[1] + 1, top[0] - 4], [-0.5, -0.2, -1], [0, -0.3, 1]);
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
      hipR: t.pelvis,
      kneeR: knee,
      ankleR: ankle,
      toeR: TOE,
    },
    { note, props: [...FIXED, ...pad] },
  );
}

const TALL = trunk(HIP, [-2, 2, -2], 2, [0, -5]);
const start = pose(TALL, -20, PAD_RIGHT, 'Bottom: heels lowered below the footplate, pad on the lower thighs just above the knees.');
const end = pose(TALL, 30, PAD_RIGHT, 'Top: risen onto the balls of the feet, sitting tall; only the ankles move.');

const capsWrong = pose(TALL, 5, PAD_ON_CAPS, 'Pad sitting on top of the kneecaps.', 0.05);
const capsRight = pose(TALL, 5, PAD_RIGHT, 'Pad on the lower thighs, just above the knees.');

const ROCK = trunk(HIP, [-26, -34, -36], -22, [0, -5]);
const rockWrong = pose(ROCK, 30, PAD_RIGHT, 'Top: torso leaning far back, heaving the pad up.');
const rockRight = pose(TALL, 30, PAD_RIGHT, 'Top: sitting tall, only the ankles move.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'pad-on-kneecaps-wrong': capsWrong,
  'pad-on-kneecaps-right': capsRight,
  'rocking-torso-wrong': rockWrong,
  'rocking-torso-right': rockRight,
});
