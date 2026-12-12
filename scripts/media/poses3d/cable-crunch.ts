import type { Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, mul3, type Figure, type V3 } from '../fk3d';

/*
 * Kneeling cable crunch with a rope from a high pulley, facing the machine about an arm's length away. Knees on the
 * floor about hip-width, shins and insteps flat behind, thighs about vertical (hips just behind the knees). Rope ends
 * held beside the head; the hands ride with the upper trunk. Top: back nearly straight. Bottom: ribs curled toward
 * the pelvis, elbows toward the thighs, hips unchanged.
 */
const sides = ['R', 'L'] as const;
const sg = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);
const DEG = Math.PI / 180;

function tower(pulley: V3, dir: 1 | -1): Prop[] {
  const back = pulley[2] + dir * 12;
  return [
    { type: 'stack', at: [pulley[0], 0, back], h: 60 },
    { type: 'frame', from: [pulley[0] - 18, 0, back], to: [pulley[0] - 18, 215, back], width: 5 },
    { type: 'frame', from: [pulley[0] + 18, 0, back], to: [pulley[0] + 18, 215, back], width: 5 },
    { type: 'frame', from: [pulley[0] - 18, 215, back], to: [pulley[0] + 18, 215, back], width: 5 },
    { type: 'frame', from: [pulley[0], pulley[1], back], to: pulley, width: 3 },
  ];
}
const PULLEY: V3 = [0, 205, 78];
const PROPS: Prop[] = [
  ...tower(PULLEY, 1),
  ...sides.map((s) => ({ type: 'cable', from: { mid: [`wrist${s}`, `hand${s}`] }, to: PULLEY, handle: 'rope' }) as Prop),
];

/** Spine segment angles (lower / mid / upper, each relative to the one below) as fk3d flexion. */
const seg = (a: number, b: number, c: number): [number, number, number] => [a, b - 3.4, c + 5.9];

interface Opt {
  /** Thigh tilt from vertical, degrees (negative = hips behind the knees). */
  thigh?: number;
  /** Pelvis tilt forward (the trunk's base angle). */
  pitch?: number;
  spine: [number, number, number];
  head: number;
  twist?: [number, number, number];
  /** Wrists in the upper-trunk frame: [forward, toward the head]. */
  grip?: [number, number];
}
function lifter(o: Opt): Figure {
  const t = (o.thigh ?? -8) * DEG;
  const knee = (s: 'R' | 'L'): V3 => [sg(s) * 11, 6, 0];
  const pelvis: V3 = [0, 6 + 44 * Math.cos(t), 44 * Math.sin(t)];
  const f = figure({ pelvis, pitch: o.pitch ?? 2 })
    .spine({ flex: o.spine, twist: o.twist ?? [0, 0, 0] })
    .head({ flex: o.head })
    .shoulder('both', { protract: 4 });
  for (const s of sides) {
    const k = knee(s);
    f.legTo(s, [k[0], 8, k[2] - 42.95], { pole: [0, -0.7, 0.7], foot: [0, -0.25, -1] });
  }
  const c = f.frame('chest');
  const [fw, upw] = o.grip ?? [10, 14];
  for (const s of sides) {
    const w = add3(add3(add3(c.o, mul3(c.z, fw)), mul3(c.y, upw)), mul3(c.x, sg(s) * 8));
    f.armTo(s, w, { pole: add3(add3(mul3(c.z, 0.5), mul3(c.y, -1)), mul3(c.x, sg(s) * 0.5)), hand: add3(mul3(c.y, 0.6), mul3(c.z, 0.4)) });
    // Rope ends held beside the head: palms facing in (toward the head).
    f.palm(s, mul3(c.x, -sg(s)));
  }
  return f;
}
const pose = (f: Figure, view: Pose['view'], note: string, camera?: { yaw: number; pitch: number }): Pose => f.pose(view, { note, props: PROPS, camera });

const TOP = seg(10, 4, 2);
const CURL = seg(10, 30, 32);
const startF = lifter({ spine: TOP, head: 2 });
const endF = lifter({ spine: CURL, head: 6 });
const start = pose(startF, 'side', 'Top: kneeling facing a high pulley, hips over the knees, rope ends held beside the head, back straight.');
const end = pose(endF, 'side', 'Bottom: ribs curled toward the pelvis, elbows toward the thighs, hips still.');

const yankWrong = pose(lifter({ spine: seg(10, 14, 12), head: 42, grip: [24, -4] }), 'side', 'Hands pulled down away from the head, chin jammed into the chest, spine barely curled.');
const yankRight = pose(endF, 'side', 'Hands fixed beside the head, ribs curled toward the pelvis.');

const hingeWrong = pose(lifter({ thigh: -30, pitch: 52, spine: seg(2, -2, 2), head: 0 }), 'side', 'Spine straight, torso tipping forward from the hips, hips sitting back behind the knees.');
const hingeRight = pose(endF, 'side', 'Hips still over the knees, spine curling down.');

// Seen from behind and above: the turned shoulders show (from the front the weight stack hides the lifter).
const TWIST_CAM = { yaw: 180, pitch: 35 };
const varTwistStart = pose(startF, 'back', 'Top, seen from behind: back straight, rope ends beside the head.', TWIST_CAM);
const varTwistEnd = pose(lifter({ spine: CURL, head: 6, twist: [0, 16, 24] }), 'back', 'Bottom, twisting: trunk curled and turned about 40° so the right elbow travels toward the left knee.', TWIST_CAM);

export default (): Record<string, Pose> => ({
  start,
  end,
  'neck-yanking-wrong': yankWrong,
  'neck-yanking-right': yankRight,
  'hips-hinging-wrong': hingeWrong,
  'hips-hinging-right': hingeRight,
  'var-twisting-start': varTwistStart,
  'var-twisting-end': varTwistEnd,
});
