import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, madd3, mul3, norm3, rotate3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Seated leg extension. Seat top at y = 50; the hip joints 8 cm above it (y = 58, z = 0), thighs flat on the seat,
 * knee joints level with the machine's pivot (hub at z = 44 on the lifter's right, lever arm down to the shin pad).
 * The shin pad (roller) rests on the lower shins just above the ankles; feet pulled up about 20°. Backrest about 10°
 * behind vertical (30° in the reclined variation). Hands hold the handles beside the hips.
 */
const DEG = Math.PI / 180;
const HIP_Y = 58;
const PIVOT: V3 = [-32, HIP_Y, 44];

interface Setup {
  /** Shin angle from hanging straight down (0) to straight out (90). */
  shin: number;
  /** Backrest recline (degrees behind vertical). */
  recline?: number;
  /** Hips shifted forward on the seat (cm): knees in front of the pivot. */
  forward?: number;
  /** Hips lifted off the seat (cm) and extra lean back. */
  lift?: number;
  /** Hip rotation: + toes in, − toes out. */
  rot?: number;
  /** Feet turned about the shins (degrees, + out). Default 4. */
  toeOut?: number;
}

/** Distance of a point in front of the backrest's surface plane (the pad surface is 12 cm behind the hip line). */
function padGap(p: V3, recline: number): number {
  const n: V3 = [0, Math.sin(recline * DEG), Math.cos(recline * DEG)];
  return (p[1] - HIP_Y) * n[1] + p[2] * n[2] + 12;
}

function build(s: Setup): Figure {
  const recline = s.recline ?? 10;
  const pitch = -recline;
  const lift = s.lift ?? 0;
  let f: Figure;
  if (!lift) {
    // Thighs flat on the seat.
    f = figure({ pelvis: [0, HIP_Y, s.forward ?? 0], pitch })
      .head({ flex: 0 })
      .leg('both', { flex: 90 + pitch, knee: 90 - s.shin, ankle: -20, rot: s.rot ?? 0, toeOut: s.toeOut ?? 4 });
  } else {
    // Hips pushed up and forward off the seat; the shins stay under the pad (ankles where they are with the hips
    // down, knees bending a little), the upper back stays against the backrest and the lower back arches away from
    // it. The trunk angle is solved so that the base of the neck keeps its gap to the pad.
    const ref = build({ ...s, lift: 0 });
    const hip: V3 = [0, HIP_Y + lift, 1];
    const target = padGap(ref.j('neck'), recline);
    const make = (p: number) => figure({ pelvis: hip, pitch: p }).spine({ flex: [-12, -6, 2] }).head({ flex: 10 });
    let lo = -80;
    let hi = 0;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (padGap(make(mid).j('neck'), recline) > target) hi = mid;
      else lo = mid;
    }
    f = make((lo + hi) / 2);
    // The raised hips pull the legs up: the shin pad swings up about the pivot until the knees are bent ~10°.
    const swing = (p: V3, a: number): V3 => add3(PIVOT, rotate3(sub3(p, PIVOT), [1, 0, 0], a * DEG));
    for (const side of ['R', 'L'] as const) {
      const sgn = side === 'R' ? -1 : 1;
      const hipJ = f.j(`hip${side}`);
      let a0 = -40;
      let a1 = 0;
      for (let i = 0; i < 40; i++) {
        const m = (a0 + a1) / 2;
        if (Math.hypot(...sub3(swing(ref.j(`ankle${side}`), m), hipJ)) > 86.6) a1 = m;
        else a0 = m;
      }
      const ankle = swing(ref.j(`ankle${side}`), a0);
      const toe = swing(ref.j(`toe${side}`), a0);
      f.legTo(side, ankle, { pole: [sgn * 0.1, 1, 0.2], foot: sub3(toe, ankle) });
    }
  }
  // Hands on the handles beside the seat (just behind the hips' lift when lifting).
  const j0 = f.joints();
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const sh = j0[`shoulder${side}`];
    let w: V3 = [sgn * 25, 52, 8];
    const d = sub3(w, sh);
    const dl = Math.hypot(...d);
    // Out of reach (leaning back): the hand slides up the handle toward the shoulder.
    if (dl > 58) w = madd3(sh, d, 58 / dl);
    f.armTo(side, w, { pole: [sgn, 0.2, -0.6], hand: [0, -0.3, 1] });
  }
  // Upright handles beside the seat: neutral grip, palms facing in.
  f.palm('both', 'in');
  return f;
}

function machine(f: Figure, s: Setup): Prop[] {
  const j = f.joints();
  const recline = s.recline ?? 10;
  const shank = norm3(sub3(j.ankleR, j.kneeR));
  // Front of the shin (in the side plane): shank turned 90° toward the toes.
  const front = norm3(rotate3(shank, [1, 0, 0], 90 * DEG));
  const frontSide = front[2] * shank[1] - front[1] * shank[2] > 0 ? front : mul3(front, -1);
  const rollerC: V3 = [0, ...madd3(madd3(j.ankleR, shank, -6), frontSide, 12).slice(1)] as V3;
  const up: V3 = [0, Math.cos(recline * DEG), -Math.sin(recline * DEG)];
  const back: V3 = [0, -Math.sin(recline * DEG), -Math.cos(recline * DEG)];
  const pb: V3 = madd3([0, HIP_Y, 0], back, 16);
  return [
    { type: 'pad', from: [0, 46, -24], to: [0, 46, 34], thickness: 8, width: 44 },
    { type: 'pad', from: madd3(pb, up, -2), to: madd3(pb, up, 62), thickness: 8, width: 42 },
    { type: 'frame', from: [0, 42, -14], to: [0, 0, -14], width: 5 },
    { type: 'frame', from: [0, 0, -30], to: [0, 0, 58], width: 5 },
    { type: 'frame', from: [-32, 0, 52], to: PIVOT, width: 5 },
    { type: 'stack', at: [-46, 0, -20], h: 75 },
    // Pivot hub, lever arm and shin pad.
    { type: 'frame', from: add3(PIVOT, [-4, 0, 0]), to: add3(PIVOT, [5, 0, 0]), width: 8 },
    { type: 'frame', from: PIVOT, to: [-32, rollerC[1], rollerC[2]], width: 4 },
    { type: 'frame', from: [-32, rollerC[1], rollerC[2]], to: [-22, rollerC[1], rollerC[2]], width: 3 },
    { type: 'roller', at: rollerC, r: 6, length: 44 },
    // Handles.
    { type: 'frame', from: [-25, 42, 8], to: [-25, 56, 8], width: 3.5 },
    { type: 'frame', from: [25, 42, 8], to: [25, 56, 8], width: 3.5 },
  ];
}

export const pose = (s: Setup, view: Pose['view'], note: string, marks?: Mark[], camera?: { yaw: number; pitch: number }): Pose => {
  const f = build(s);
  return f.pose(view, { note, props: machine(f, s), marks, camera });
};

const PIVOT_MARK: Mark[] = [{ type: 'label', at: add3(PIVOT, [0, -16, -6]), text: 'pivot', anchor: 'middle' }];
const START: Setup = { shin: 0 };
const END: Setup = { shin: 86 };
const start = pose(START, 'side', 'Start: knees bent about 90°, knee joints level with the pivot, pad on the lower shins, hands on the handles.');
const end = pose(END, 'side', 'Top: knees straight or nearly straight, hips down on the seat.');

const offWrong = pose({ shin: 30, forward: 13 }, 'side', 'Knee joint well in front of the machine’s pivot.', PIVOT_MARK);
const offRight = pose({ shin: 30 }, 'side', 'Knee joint level with the pivot, pad on the lower shin above the ankle.', PIVOT_MARK);

const liftWrong = pose({ shin: 86, lift: 9 }, 'side', 'Top: hips pushed up off the seat, lower back arched away from the backrest.');
const liftRight = pose(END, 'side', 'Top: hips down on the seat, hands on the handles.');

// ---- variations (each a looping rep: knees bent -> straight)
const varReclineStart = pose({ shin: 0, recline: 30 }, 'side', 'Seat reclined about 30° behind vertical, start: knees bent about 90°.');
const varRecline = pose({ shin: 86, recline: 30 }, 'side', 'Seat reclined about 30° behind vertical (hips more open), legs straight.');
// Seen from above, where the turn of the feet shows (from the front the feet are end-on).
// At the start the shin pad holds the ankles, so the feet turn at the shins; straight, the whole leg turns.
const varInStart = pose({ shin: 0, toeOut: -26 }, 'top', 'Knees bent, toes turned in about 30°.', [
  { type: 'label', at: { mid: ['toeR', 'toeL'], dz: 18 }, text: 'toes in', anchor: 'middle' },
]);
const varIn = pose({ shin: 86, rot: 30 }, 'top', 'Legs straight, toes turned in about 30°.', [
  { type: 'label', at: { mid: ['toeR', 'toeL'], dz: 18 }, text: 'toes in', anchor: 'middle' },
]);
const varOutStart = pose({ shin: 0, toeOut: 34 }, 'top', 'Knees bent, toes turned out about 30°.', [
  { type: 'label', at: { mid: ['toeR', 'toeL'], dz: 18 }, text: 'toes out', anchor: 'middle' },
]);
const varOut = pose({ shin: 86, rot: -30 }, 'top', 'Legs straight, toes turned out about 30°.', [
  { type: 'label', at: { mid: ['toeR', 'toeL'], dz: 18 }, text: 'toes out', anchor: 'middle' },
]);

export default (): Record<string, Pose> => ({
  start,
  end,
  'knee-off-pivot-wrong': offWrong,
  'knee-off-pivot-right': offRight,
  'hips-lifting-wrong': liftWrong,
  'hips-lifting-right': liftRight,
  'var-seat-reclined-start': varReclineStart,
  'var-seat-reclined-end': varRecline,
  'var-toes-in-start': varInStart,
  'var-toes-in-end': varIn,
  'var-toes-out-start': varOutStart,
  'var-toes-out-end': varOut,
});
