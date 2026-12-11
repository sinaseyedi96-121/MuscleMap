import type { Pose, Prop } from '../../../src/schema/pose';
import { HEAD_UPRIGHT, ik, side, trunk, trunkAt, UPRIGHT, type Trunk, type V } from '../fk';

/*
 * Conventional deadlift with large plates (bar centre 22.5 cm up on the floor). Feet flat: ankle x = 0,
 * toes x = 19, mid-foot about x = 8. Arms hang straight from the shoulders to the bar; the body is solved
 * from the bar: shoulder placed over / just in front of the bar, trunk at the given lean, knee by IK.
 */
const ANKLE: V = [0, 7];
const TOE: V = [19, 3];
const PLATE_R = 22.5;
const BAR_PROP: Prop = { type: 'barbell', at: { mid: ['wristR', 'handR'] }, plates: 'large' };

interface Body {
  t: Trunk;
  knee: V;
  wrist: V;
  elbow: V;
}

/** Arms straight from the shoulder to a bar at `bar`; shoulder `ahead` cm in front of the wrist. */
function fromBar(bar: V, ahead: number, lean: [number, number, number], head: number, sh: V = [1, -5]): Body {
  const wrist: V = [bar[0], bar[1] + 3.75];
  const shoulder: V = [wrist[0] + ahead, wrist[1] + Math.sqrt(58.9 * 58.9 - ahead * ahead)];
  const t = trunkAt(shoulder, lean, head, sh);
  const knee = ik(t.pelvis, ANKLE, 44, 43, 1);
  return { t, knee, wrist, elbow: [wrist[0] + (ahead * 26) / 59, wrist[1] + (26 * (shoulder[1] - wrist[1])) / 59] };
}

function pose(b: Body, note: string): Pose {
  return side(
    {
      head: b.t.head,
      neck: b.t.neck,
      thorax: b.t.thorax,
      lumbar: b.t.lumbar,
      pelvis: b.t.pelvis,
      shoulderR: b.t.shoulder,
      elbowR: b.elbow,
      wristR: b.wrist,
      handR: [b.wrist[0] + 0.3, b.wrist[1] - 7.5],
      hipR: b.t.pelvis,
      kneeR: b.knee,
      ankleR: ANKLE,
      toeR: TOE,
    },
    { note, props: [BAR_PROP] },
  );
}

// Set-up: bar over the mid-foot touching the shins, shoulders just in front of the bar, back flat, chest up.
const SETUP = fromBar([9.5, PLATE_R], 4, [56, 58, 58], 30);
// Lockout: standing tall, bar against the thighs.
const LOCK_T = trunk([0, 93], UPRIGHT, HEAD_UPRIGHT, [0, -5]);
const lockWrist: V = [8.5, LOCK_T.shoulder[1] - Math.sqrt(58.9 * 58.9 - 7.5 * 7.5)];
const LOCK: Body = {
  t: LOCK_T,
  knee: [2, 50],
  wrist: lockWrist,
  elbow: [LOCK_T.shoulder[0] + (7.5 * 33) / 58.9, LOCK_T.shoulder[1] - (33 * (LOCK_T.shoulder[1] - lockWrist[1])) / 58.9],
};

const start = pose(SETUP, 'Start: bar over the mid-foot against the shins, back flat, chest up, arms straight.');
const end = pose(LOCK, 'Lockout: standing tall, hips and knees straight, bar against the thighs.');

const ROUND = fromBar([9.5, PLATE_R], 4, [18, 80, 92], 70, [3, -4]);
const roundedWrong = pose(ROUND, 'Start with the lower back rounded, bar on the floor.');
const roundedRight = pose(SETUP, 'Start: neutral spine, chest up, bar over the mid-foot, shoulders just in front of the bar.');

// Bar at knee height: shins about vertical, same back angle as the start.
const KNEE_RIGHT = fromBar([10, 50], 5, [52, 54, 54], 30);
const KNEE_WRONG = fromBar([21, 50], 6, [60, 62, 62], 34);
const awayWrong = pose(KNEE_WRONG, 'Bar at knee height, a hand’s width in front of the legs.');
const awayRight = pose(KNEE_RIGHT, 'Bar at knee height, touching the legs, over the mid-foot.');
/** Mid keyframe: without it the knees would still be forward when the bar passes them (bar through the knees). */
const mid = pose(KNEE_RIGHT, 'Halfway: bar at knee height against the legs, shins about vertical, back angle unchanged.');

// Leaning back at the top: hips pushed forward, upper body behind them, lower back arched.
const LEAN_T = trunk([7, 92], [-6, -22, -26], -12, [0, -5]);
const leanWrist: V = [12, 84];
const leanBody: Body = {
  t: LEAN_T,
  knee: ik(LEAN_T.pelvis, ANKLE, 44, 43, 1),
  wrist: leanWrist,
  elbow: ik(LEAN_T.shoulder, leanWrist, 33, 26, -1),
};
const leanWrong = pose(leanBody, 'Lockout with the hips pushed forward and the upper body leaning back.');
const leanRight = pose(LOCK, 'Lockout standing tall: hips and knees straight, ribs down.');

export default (): Record<string, Pose> => ({
  start,
  mid,
  end,
  'rounded-back-wrong': roundedWrong,
  'rounded-back-right': roundedRight,
  'bar-away-wrong': awayWrong,
  'bar-away-right': awayRight,
  'leaning-back-at-top-wrong': leanWrong,
  'leaning-back-at-top-right': leanRight,
});
