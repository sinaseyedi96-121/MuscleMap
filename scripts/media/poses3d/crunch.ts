import type { Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, mul3, type Figure } from '../fk3d';

/*
 * Crunch, lying face up on the floor, head toward −z. Knees bent about 90°, feet flat about hip-width, arms crossed on
 * the chest. Start: head and back on the floor. End: head, shoulders and upper back curled up (upper trunk ~30° up),
 * shoulder blades just off the floor, lower back still down, chin slightly tucked.
 */
const sides = ['R', 'L'] as const;
const sg = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);

/** Spine segment angles (degrees, lower / mid / upper) turned into fk3d flexion (the kit adds a standing curve). */
export const seg = (a: number, b: number, c: number): [number, number, number] => [a, b - 3.4, c + 5.9];

type Arms = 'crossed' | 'beside-head' | 'pulling' | 'overhead';
interface Opt {
  spine: [number, number, number];
  head: number;
  arms?: Arms;
  pitch?: number;
  twist?: [number, number, number];
  side?: [number, number, number];
}
export function lifter(o: Opt): Figure {
  const f = figure({ pelvis: [0, 11, 0], pitch: o.pitch ?? -90 })
    .spine({ flex: o.spine, twist: o.twist ?? [0, 0, 0], side: o.side ?? [0, 0, 0] })
    .head({ flex: o.head })
    .shoulder('both', { protract: 4 });
  for (const s of sides) f.legTo(s, [sg(s) * 13, 7, 56], { foot: 'flat', toeOut: 6, pole: [sg(s) * 0.2, 1, 0.3] });
  const c = f.frame('chest');
  const h = f.frame('head');
  for (const s of sides) {
    const arms = o.arms ?? 'crossed';
    if (arms === 'crossed') {
      // Hand on the opposite shoulder, forearms crossed on the chest.
      const w = add3(add3(add3(c.o, mul3(c.x, -sg(s) * 9)), mul3(c.y, -9 + (s === 'R' ? 0 : -4))), mul3(c.z, s === 'R' ? 12 : 15));
      f.armTo(s, w, { pole: add3(mul3(c.x, sg(s)), mul3(c.y, -0.8)), hand: add3(mul3(c.x, -sg(s)), mul3(c.y, 0.4)) });
      f.palm(s, mul3(c.z, -1)); // palm flat on the chest
    } else if (arms === 'beside-head' || arms === 'pulling') {
      const behind = arms === 'pulling';
      const w = add3(add3(h.o, mul3(h.x, sg(s) * (behind ? 5 : 11))), mul3(h.z, behind ? -11 : -2));
      f.armTo(s, w, { pole: add3(mul3(c.x, sg(s)), mul3(c.z, behind ? 0.6 : 0.2)), hand: behind ? mul3(h.x, -sg(s)) : add3(mul3(h.y, 1), mul3(h.z, -0.3)) });
      // Palms toward the head: on the back of the head (pulling), or fingertips beside it.
      f.palm(s, behind ? h.z : mul3(h.x, -sg(s)));
    } else {
      f.arm(s, { elev: 178, plane: 88, elbow: 2 }).palm(s, 'in');
    }
  }
  return f;
}
const pose = (f: Figure, view: Pose['view'], note: string, camera?: { yaw: number; pitch: number }, props?: Prop[]): Pose => f.pose(view, { note, camera, props });
/** The near arm hides the head in a pure side view; turn a little toward the front. */
const NECK_CAM = { yaw: 62, pitch: 14 };

const FLAT = seg(0, 0, 0);
const CURL = seg(2, 12, 18);
const startF = lifter({ spine: FLAT, head: -6 });
const endF = lifter({ spine: CURL, head: 8 });
const start = pose(startF, 'side', 'Start: lying on the back, knees bent about 90°, feet flat, arms crossed on the chest, head on the floor.');
const end = pose(endF, 'side', 'Top: head, shoulders and upper back curled up, shoulder blades just off the floor, lower back down.');

const yankWrong = pose(lifter({ spine: seg(0, 5, 8), head: 46, arms: 'pulling' }), 'side', 'Hands behind the head pulling it forward, chin pressed to the chest, upper back barely curled.', NECK_CAM);
const yankRight = pose(lifter({ spine: CURL, head: 8, arms: 'beside-head' }), 'side', 'Fingertips light beside the head, a gap between chin and chest, upper back curled.', NECK_CAM);

// Sitting all the way up: pelvis tipped up, hips bent, the whole trunk raised ~75°.
// The feet are hooked under a padded bar (the fix asks for the feet free, so the right figure has none).
const FOOT_ANCHOR: Prop[] = [
  { type: 'roller', at: [0, 14, 64], r: 5, axis: [1, 0, 0], length: 50 },
  { type: 'frame', from: [-27, 14, 64], to: [-27, 0, 64], width: 3.5 },
  { type: 'frame', from: [27, 14, 64], to: [27, 0, 64], width: 3.5 },
  { type: 'frame', from: [-27, 0, 64], to: [27, 0, 64], width: 3.5 },
];
const sitWrong = pose(
  lifter({ spine: seg(14, 12, 6), head: 8, pitch: -48 }),
  'side',
  'Feet hooked under a pad, torso raised almost to sitting (about 75°), lower back off the floor, hips bent.',
  undefined,
  FOOT_ANCHOR,
);
const sitRight = pose(endF, 'side', 'Only the shoulder blades off the floor, lower back down.');

// Twisting: the curled thorax turns ~35° to the left and bends a little toward the left, so the right shoulder blade is
// well off the floor and travels toward the left knee while the left one stays low. Seen from the feet and above.
const TWIST_CAM = { yaw: 0, pitch: 60 };
const varTwistStart = pose(startF, 'front', 'Start: lying on the back, arms crossed on the chest, head on the floor.', TWIST_CAM);
const varTwistEnd = pose(lifter({ spine: seg(2, 14, 20), head: 8, twist: [2, 14, 20], side: [0, 4, 6] }), 'front', 'Top, twisting: right shoulder curled up toward the left knee, trunk turned about 35°, left shoulder lower.', TWIST_CAM);
const varOverheadStart = pose(lifter({ spine: FLAT, head: -6, arms: 'overhead' }), 'side', 'Start with the arms straight overhead, resting back past the head.');
const varOverheadEnd = pose(lifter({ spine: CURL, head: 6, arms: 'overhead' }), 'side', 'Top with the arms straight, reaching back past the head in line with the upper trunk.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'neck-yanking-wrong': yankWrong,
  'neck-yanking-right': yankRight,
  'sitting-all-the-way-up-wrong': sitWrong,
  'sitting-all-the-way-up-right': sitRight,
  'var-twisting-start': varTwistStart,
  'var-twisting-end': varTwistEnd,
  'var-arms-overhead-start': varOverheadStart,
  'var-arms-overhead-end': varOverheadEnd,
});
