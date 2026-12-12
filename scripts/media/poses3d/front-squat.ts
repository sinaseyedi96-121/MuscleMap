import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, madd3, mul3, type Figure, type V3 } from '../fk3d';

/*
 * Barbell front squat. The bar rests on the front of the shoulders (front delts), in front of the throat: 12 cm in
 * front of the spine line and 4 cm below the base of the neck. Clean grip: fingertips under the bar just outside the
 * shoulders, wrists bent back, elbows high with the upper arms about level. Feet about shoulder-width, toes out ~20°.
 * The whole-body lean (pitch) of every pose is solved so the bar sits over the middle of the foot.
 */
const DEG = Math.PI / 180;
const MIDFOOT = 6;
const STANCE = 17;
const TOE_OUT = 20;
const GRIP = 29;

type Arms = 'clean' | 'dropped' | 'cross';
interface Setup {
  pelvis: [number, number];
  spine?: [number, number, number];
  head?: number;
  arms?: Arms;
  /** Bar position in the chest frame (down from the base of the neck, out in front of the spine). */
  bar?: { down: number; out: number };
  knees?: 'in';
  barZ?: number;
  /** Fixed whole-body lean (degrees) instead of solving it so the bar sits over the middle of the foot. */
  lean?: number;
}
const RACK = { down: 4, out: 12 };

function barOf(f: Figure, s: Setup): V3 {
  const c = f.frame('chest');
  const b = s.bar ?? RACK;
  return madd3(madd3(c.o, c.y, -b.down), c.z, b.out);
}

function build(s: Setup, pitch: number): Figure {
  const f = figure({ pelvis: [0, s.pelvis[0], s.pelvis[1]], pitch })
    .spine({ flex: s.spine ?? [0, 0, 0] })
    .head({ flex: s.head ?? 0 })
    .shoulder('both', { protract: 6, elevate: 4 });
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const toe: V3 = [sgn * Math.sin(TOE_OUT * DEG), 0, Math.cos(TOE_OUT * DEG)];
    const pole: V3 = s.knees === 'in' ? [-sgn * 0.09, 0, 1] : toe;
    f.legTo(side, [sgn * STANCE, 7, 0], { pole, foot: 'flat', toeOut: TOE_OUT });
  }
  const c = f.frame('chest');
  const bar = barOf(f, s);
  const arms = s.arms ?? 'clean';
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    if (arms === 'cross') {
      // Arms crossed: each hand on top of the bar at the opposite shoulder, elbows high and forward.
      const w = add3(madd3(madd3(bar, c.y, 5), c.z, 2 + (side === 'R' ? 2.5 : 0)), [-sgn * 12, 0, 0]);
      f.armTo(side, w, { pole: madd3(c.z, c.y, side === 'R' ? 0.25 : 0.05), hand: madd3(c.x, c.y, -sgn * 0.0 - 0.3).map((v, i) => (i === 0 ? -sgn * 1 : v)) as V3 });
    } else {
      // Clean grip: wrist a hand's length in front of the bar and level with it, the hand bent back ~65° from
      // the forearm so it points back and down toward the shoulder, palm up, fingertips under the bar (the bar rests
      // on them). With the elbows dropped the wrist sits higher in front of the bar (the bar rolls onto the palms).
      // Shoulder, elbow and wrist almost line up front to back, so the pole aims at an explicit elbow target: upper arm
      // level and pointing forward (or down about 50° when the elbows drop).
      const drop = arms === 'dropped';
      const w = add3(madd3(madd3(bar, c.y, drop ? 3.5 : 0), c.z, drop ? 5 : 7), [sgn * GRIP, 0, 0]);
      const sh = f.j(`shoulder${side}`);
      const dir = drop ? [sgn * 0.12, -1.1, 0.75] : [sgn * 0.05, -0.2, 1];
      const target = add3(sh, add3(add3(mul3(c.x, dir[0]), mul3(c.y, dir[1])), mul3(c.z, dir[2])).map((v) => v * 30) as V3);
      const pole = add3(target, mul3(add3(sh, w), -0.5));
      f.armTo(side, w, { pole, hand: madd3(c.z, c.y, drop ? 0.15 : 0.3).map((v) => -v) as V3 });
    }
  }
  // Clean grip: wrists bent back, palms up under the bar. Crossed arms: hands on top of the bar, palms down.
  f.palm('both', arms === 'cross' ? 'down' : 'up');
  return f;
}

function solve(s: Setup): Figure {
  if (s.lean !== undefined) return build(s, s.lean);
  let lo = -20;
  let hi = 70;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (barOf(build(s, m), s)[2] > (s.barZ ?? MIDFOOT)) hi = m;
    else lo = m;
  }
  return build(s, (lo + hi) / 2);
}

const barbell = (f: Figure, s: Setup): Prop => ({ type: 'barbell', at: barOf(f, s), plates: 'large' });
const pose = (f: Figure, s: Setup, view: Pose['view'], note: string, marks?: Mark[], camera?: { yaw: number; pitch: number }): Pose =>
  f.pose(view, { note, props: [barbell(f, s)], marks, camera });
/** Side camera turned a little toward the front, so the see-through end plate does not cover the rack position. */
const SIDE_TURNED = { yaw: 68, pitch: 5 };

const STAND: Setup = { pelvis: [93.6, -1], spine: [0, 0, 0], head: 0 };
const BOTTOM: Setup = { pelvis: [50, -12], spine: [-4, -2, 0], head: -12 };

const start = pose(solve(STAND), STAND, 'side', 'Standing tall, bar on the front of the shoulders, fingertips under the bar, elbows high.', undefined, SIDE_TURNED);
const endF = solve(BOTTOM);
const end = pose(endF, BOTTOM, 'side', 'Bottom: thighs about parallel, torso fairly upright, knees forward over the toes, heels down, elbows high.', undefined, SIDE_TURNED);

// Elbows dropping: upper arms pointing down, upper back rounded, torso tipped forward, bar rolling forward.
const DROP: Setup = { ...BOTTOM, spine: [2, 12, 18], head: 6, arms: 'dropped', bar: { down: 6, out: 16 }, lean: 4 };
const dropWrong = pose(solve(DROP), DROP, 'side', 'Bottom: elbows dropped, upper back rounded, torso tipped forward, bar rolling forward.', undefined, SIDE_TURNED);
const dropRight = pose(endF, BOTTOM, 'side', 'Bottom: elbows high, upper arms near level, chest up.', undefined, SIDE_TURNED);

// Knees caving, front view, rising from the bottom.
const MID: Setup = { pelvis: [64, -9], spine: [-4, -2, 0], head: -8 };
const CAVE: Setup = { ...MID, knees: 'in' };
const caveWrong = pose(solve(CAVE), CAVE, 'front', 'Rising from the bottom, knees collapsed inward, well inside the feet.', [
  { type: 'arrow', from: { joint: 'kneeR', dx: -22 }, to: { joint: 'kneeR', dx: -7 } },
  { type: 'arrow', from: { joint: 'kneeL', dx: 22 }, to: { joint: 'kneeL', dx: 7 } },
]);
const caveRight = pose(solve(MID), MID, 'front', 'Rising from the bottom, knees tracking over the toes.');

// ---- variations
const CROSS: Setup = { ...STAND, arms: 'cross' };
const varCrossStart = pose(solve(CROSS), CROSS, 'three-quarter', 'Arms crossed, standing: each hand on top of the bar at the opposite shoulder, elbows high.');
const CROSS_BOTTOM: Setup = { ...BOTTOM, arms: 'cross' };
const varCross = pose(solve(CROSS_BOTTOM), CROSS_BOTTOM, 'three-quarter', 'Arms crossed, bottom: elbows kept high so the bar stays on the shoulders.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'elbows-dropping-wrong': dropWrong,
  'elbows-dropping-right': dropRight,
  'knees-caving-wrong': caveWrong,
  'knees-caving-right': caveRight,
  'var-cross-arm-start': varCrossStart,
  'var-cross-arm-end': varCross,
});
