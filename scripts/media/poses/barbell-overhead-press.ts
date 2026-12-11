import type { Pose, Prop } from '../../../src/schema/pose';
import { add, arm3, ik, side, sideOf, trunk, type Trunk, type V, type V3 } from '../fk';

/*
 * Standing barbell overhead press, grip just outside the shoulders, small plates so the face stays visible.
 * Arms are placed in 3D (x = front view's x with the figure's right side negative, y up, z = side view's x)
 * and projected to the side view. Feet flat: ankle x = 0, mid-foot about x = 7.
 * The upper arm turns about 150° on screen (down-forward at the rack → straight up), so there is a mid
 * keyframe with the bar passing the forehead.
 */
const GRIP_X = -25; // right hand, front view
const POLE: V3 = [-0.4, -1, 0.6]; // elbows down, a little out and forward
const barAt = (at: 'palm' | 'fingers'): Prop => ({
  type: 'barbell',
  at: at === 'palm' ? { mid: ['wristR', 'handR'] } : 'handR',
  plates: 'small',
});

interface Spec {
  t: Trunk;
  /** Wrist in the side view. */
  wrist: V;
  /** Wrist bent back by this many degrees (hand tipped toward the head). */
  bend?: number;
  hip?: V;
  knee?: V;
  bar?: 'palm' | 'fingers';
}

function pose(s: Spec, note: string): Pose {
  const sh: V3 = [-19, s.t.shoulder[1], s.t.shoulder[0]];
  const a = arm3(sh, [GRIP_X, s.wrist[1], s.wrist[0]], POLE);
  const wrist = sideOf(a.wrist);
  let hand = sideOf(a.hand);
  if (s.bend) {
    const d = [hand[0] - wrist[0], hand[1] - wrist[1]];
    const r = (s.bend * Math.PI) / 180;
    hand = add(wrist, [d[0] * Math.cos(r) - d[1] * Math.sin(r), d[0] * Math.sin(r) + d[1] * Math.cos(r)]);
  }
  const hip = s.hip ?? s.t.pelvis;
  return side(
    {
      head: s.t.head,
      neck: s.t.neck,
      thorax: s.t.thorax,
      lumbar: s.t.lumbar,
      pelvis: s.t.pelvis,
      shoulderR: s.t.shoulder,
      elbowR: sideOf(a.elbow),
      wristR: wrist,
      handR: hand,
      hipR: hip,
      kneeR: s.knee ?? ik(hip, [0, 7], 44, 43, 1),
      ankleR: [0, 7],
      toeR: [19, 3],
    },
    { note, props: [barAt(s.bar ?? 'palm')] },
  );
}

// Rack: bar on the front of the shoulders, wrists stacked, ribs down, head pulled back a touch.
const RACK_T = trunk([0, 93], [-2, 0, -3], -6, [0, -5]);
const RACK: Spec = { t: RACK_T, wrist: add(RACK_T.shoulder, [15, -1.5]), knee: [2, 50] };
// Halfway: bar passing the forehead, head back out of its way, torso upright.
const HALF_T = trunk([0, 93], [-2, 0, -3], -10, [0, -4]);
const HALF: Spec = { t: HALF_T, wrist: [13, 168], knee: [2, 50] };
// Lockout: bar over the mid-foot, arms straight, shoulders shrugged up, head forward through the arms.
const TOP_T = trunk([0, 93], [-2, 0, 0], 12, [0, -3]);
const topWrist = (t: Trunk, x: number): V => {
  const dz = x - t.shoulder[0];
  return [x, t.shoulder[1] + Math.sqrt(58.9 * 58.9 - 36 - dz * dz)];
};
const TOP: Spec = { t: TOP_T, wrist: topWrist(TOP_T, 7), knee: [2, 50] };

const start = pose(RACK, 'Start: bar on the front of the shoulders, low in the palms, forearms vertical.');
const mid = pose(HALF, 'Halfway: bar passing the forehead, head moved back out of its way.');
const end = pose(TOP, 'Top: arms straight, bar over the middle of the foot, head slightly forward.');

// Leaning back: hips pushed forward, torso leaning back with a big lower-back arch (bar passing the face).
const LEAN_T = trunk([8, 92], [-12, -26, -30], -20, [0, -4]);
const leanWrong = pose({ t: LEAN_T, wrist: add(LEAN_T.shoulder, [16, 24]) }, 'Pressing with the hips pushed forward and the torso leaning back.');
const leanRight = pose(HALF, 'Glutes and abs tight, ribs down, torso nearly upright.');

const outWrong = pose({ t: TOP_T, wrist: topWrist(TOP_T, 27), knee: [2, 50] }, 'Top: bar well in front of the head, arms angled forward.');
const outRight = pose(TOP, 'Top: bar over the middle of the foot, head slightly forward through the arms.');

const bentWrong = pose({ ...RACK, bend: 68, bar: 'fingers' }, 'Start: wrists bent far back, bar in the fingers.');
const bentRight = pose(RACK, 'Start: bar low in the palms, wrists stacked over the forearms.');

export default (): Record<string, Pose> => ({
  start,
  mid,
  end,
  'leaning-back-wrong': leanWrong,
  'leaning-back-right': leanRight,
  'bar-out-front-wrong': outWrong,
  'bar-out-front-right': outRight,
  'wrists-bent-back-wrong': bentWrong,
  'wrists-bent-back-right': bentRight,
});
