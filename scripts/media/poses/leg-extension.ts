import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add, dn, go, ik, mul, side, sub, trunk, unit, type Trunk, type V } from '../fk';

/*
 * Seated leg extension, side view facing right. Seat top at y = 50, thigh flat on it (hip and knee 8 cm
 * above the seat), knee joint level with the machine's pivot (drawn as a hub with the lever arm behind the
 * leg). The shin pad (roller) sits on the lower shin: it is tied to the foot (`mid` of ankle and toe plus a
 * small offset), so the feet are kept pulled up (about 20° past neutral) in every pose and the pad follows
 * the shin through the lift. Hands hold the handles beside the hips.
 */
const PIVOT: V = [44, 58];
const HIP: V = [0, 58];
const HANDLE: V = [8, 58];
const BASE = trunk(HIP, [-10, -8, -12], -6, [0, -5]);

const u = unit(sub(BASE.neck, BASE.pelvis));
const behind: V = [-u[1], u[0]];
const SEAT: Prop[] = [
  { type: 'frame', from: [6, 42], to: [6, 0], width: 4 },
  { type: 'frame', from: [-26, 46], to: [-26, 0], width: 4 },
  { type: 'pad', from: [-26, 46], to: [36, 46], thickness: 8 },
  { type: 'pad', from: add(add(BASE.pelvis, mul(behind, 17)), mul(u, -4)), to: add(add(BASE.neck, mul(behind, 15)), mul(u, 6)), thickness: 8 },
];
const ROLLER: Prop = { type: 'roller', at: { mid: ['ankleR', 'toeR'], dy: 3 }, r: 6 };
const LEVER: Prop = { type: 'frame', from: PIVOT, to: { mid: ['ankleR', 'toeR'], dy: 3 }, width: 4, layer: 'back' };
const HUB: Prop = { type: 'bar', at: PIVOT, layer: 'front' };
const GRIP: Prop = { type: 'bar', at: HANDLE, layer: 'front' };

/** Shank `shank` degrees from hanging straight down (dn convention, + = forward); foot pulled up 20° past neutral. */
function leg(knee: V, shank: number) {
  const ankle = go(knee, 43, dn(shank));
  return { ankle, toe: go(ankle, 19.4, dn(shank + 90 + 20)) };
}

function pose(t: Trunk, hip: V, knee: V, shank: number, note: string, marks: Mark[] = []): Pose {
  const l = leg(knee, shank);
  const hd = unit(sub(HANDLE, t.shoulder));
  const wrist = sub(HANDLE, mul(hd, 4));
  const a = { elbow: ik(t.shoulder, wrist, 33, 26, -1), wrist, hand: add(wrist, mul(hd, 8)) };
  return side(
    {
      head: t.head,
      neck: t.neck,
      thorax: t.thorax,
      lumbar: t.lumbar,
      pelvis: t.pelvis,
      shoulderR: t.shoulder,
      elbowR: a.elbow,
      wristR: a.wrist,
      handR: a.hand,
      hipR: hip,
      kneeR: knee,
      ankleR: l.ankle,
      toeR: l.toe,
    },
    { note, props: [...SEAT, LEVER, ROLLER, HUB, GRIP], marks },
  );
}

const start = pose(BASE, HIP, PIVOT, -5, 'Bottom: knees bent about 95°, knee joints level with the pivot, pad on the lower shins.');
const end = pose(BASE, HIP, PIVOT, 82, 'Top: legs nearly straight, hips down on the seat, hands on the handles.');

// Knee off the pivot: sitting too far forward, knee joint about 10 cm in front of the pivot.
const PIVOT_LINE: Mark[] = [{ type: 'line', from: [PIVOT[0], PIVOT[1] + 16], to: [PIVOT[0], PIVOT[1] - 16], dashed: true }];
const FWD: V = [10, 0];
const offWrong = pose(
  trunk(add(HIP, FWD), [-10, -8, -12], -6, [0, -5]),
  add(HIP, FWD),
  add(PIVOT, FWD),
  -5,
  "Knee joint well in front of the machine's pivot.",
  PIVOT_LINE,
);
const offRight = pose(BASE, HIP, PIVOT, -5, 'Knee joint level with the pivot, pad on the lower shin above the ankle.', PIVOT_LINE);

// Hips lifting at the top: pelvis rises off the seat, torso leans back, arms pulling on the handles.
const LIFT_HIP: V = [PIVOT[0] - Math.sqrt(44 * 44 - 7 * 7), PIVOT[1] + 7];
const LIFT_T = trunk(LIFT_HIP, [-20, -22, -26], -14, [0, -5]);
const liftWrong = pose(LIFT_T, LIFT_HIP, PIVOT, 82, 'Top: hips rising off the seat, torso leaning back.');
const liftRight = pose(BASE, HIP, PIVOT, 82, 'Top: hips down on the seat, hands on the handles.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'knee-off-pivot-wrong': offWrong,
  'knee-off-pivot-right': offRight,
  'hips-lifting-wrong': liftWrong,
  'hips-lifting-right': liftRight,
});
