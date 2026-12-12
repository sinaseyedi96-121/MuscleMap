import type { Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, madd3, mul3, norm3, type Figure, type V3 } from '../fk3d';
import { FLAT_BENCH, flatLifter, palmOnHandle, sgnOf } from './dumbbell-bench-press';

/*
 * Dumbbell fly on a flat bench (same lifter as the dumbbell bench press). The elbows keep a fixed bend of ~18°,
 * so each wrist stays 58 cm from its shoulder. Arm directions are given in the upper-trunk ("chest") frame:
 * x = the figure's left, y = toward the head, z = out of the chest. That keeps the same arc on the incline bench.
 * Also exports the adjustable incline bench and lifter used by the incline presses.
 */
const DEG = Math.PI / 180;
export const reach = (bend: number) => Math.sqrt(33 * 33 + 26 * 26 + 2 * 33 * 26 * Math.cos(bend * DEG));

/** Chest-frame vector → world. */
export function chestDir(f: Figure, v: V3): V3 {
  const c = f.frame('chest');
  return add3(add3(mul3(c.x, v[0]), mul3(c.y, v[1])), mul3(c.z, v[2]));
}
/** Chest-frame point (origin at the neck) → world. */
export const chestPt = (f: Figure, v: V3): V3 => add3(f.frame('chest').o, chestDir(f, v));
const mx = (v: V3): V3 => [-v[0], v[1], v[2]];

/**
 * Both arms: wrist `reach(bend)` from the shoulder along `dir` (chest frame, right side; the left mirrors), elbow toward
 * `pole` (chest frame, right side), hand along `hand` (chest frame).
 */
export function flyArms(dir: V3, pole: V3, bend: number, hand?: V3): (f: Figure) => void {
  return (f) => {
    const r = reach(bend) - (bend === 0 ? 0.02 : 0);
    for (const s of ['R', 'L'] as const) {
      const m = (v: V3) => (s === 'R' ? v : mx(v));
      const d = norm3(chestDir(f, m(dir)));
      f.armTo(s, madd3(f.j(`shoulder${s}`), d, r), { pole: chestDir(f, m(pole)), hand: hand ? chestDir(f, m(hand)) : undefined });
    }
  };
}

// ---------------------------------------------------------------- incline bench (shared with the incline presses)
const SEAT_TOP = 46;
const PELVIS: V3 = [0, SEAT_TOP + 13, 0];

/** Lifter on an incline bench whose back pad is `angle`° above horizontal. `arch` lifts the hips into a bridge. */
export function inclineLifter(angle: number, arms: (f: Figure) => void, o: { arch?: boolean } = {}): Figure {
  const pitch = -(90 - angle);
  const body = (extra: number, flex: [number, number, number], head: number) =>
    figure({ pelvis: PELVIS, pitch: pitch + extra }).spine({ flex }).head({ flex: head }).shoulder('both', { protract: -8 });
  let f = body(0, [6, -9, 0], 4);
  if (o.arch) {
    // Hips up and forward off the seat, lower back arched hard; the upper back stays on the pad.
    const neck = f.j('neck');
    f = body(16, [-6, -40, 4], 20);
    f.at('neck', neck);
  }
  for (const s of ['R', 'L'] as const) {
    const sgn = sgnOf(s);
    f.legTo(s, [sgn * 24, 7, 50], { foot: 'flat', toeOut: 12, pole: [sgn * 0.3, 0.6, 1] });
  }
  arms(f);
  return f;
}

/** Seat, back pad at `angle`, legs and base. */
export function inclineBench(angle: number): Prop[] {
  const f = figure({ pelvis: PELVIS, pitch: -(90 - angle) });
  const p = f.frame('pelvis');
  const back = (t: number, off = 17): V3 => madd3(madd3(p.o, p.z, -off), p.y, t);
  const strut = back(28, 21);
  return [
    { type: 'pad', from: back(-6), to: back(78), thickness: 8, width: 28 },
    { type: 'pad', from: [0, SEAT_TOP - 4, -8], to: [0, SEAT_TOP - 4, 30], thickness: 8, width: 28 },
    { type: 'frame', from: [0, SEAT_TOP - 8, 10], to: [0, 2, 10], width: 3 },
    { type: 'frame', from: strut, to: [0, 2, strut[2]], width: 3 },
    { type: 'frame', from: [0, 2, strut[2] - 10], to: [0, 2, 30], width: 4 },
  ];
}

// ---------------------------------------------------------------- the fly
const BEND = 20;
const TOP_DIR: V3 = [0.2, -0.08, 1];
const TOP_POLE: V3 = [-1, 0, 0];
const OPEN_DIR: V3 = [-0.97, -0.2, -0.16];
const OPEN_POLE: V3 = [0, -0.4, -1];
const HANDLE_TOP: V3 = [0, 1, 0]; // palms facing each other: handles along the body
const dumbbellsAlong = (f: Figure, along: V3): Prop[] =>
  (['R', 'L'] as const).map((s) => ({ type: 'dumbbell', at: { mid: [`wrist${s}`, `hand${s}`] }, axis: chestDir(f, along) }) as Prop);

const make = (f: Figure, view: Pose['view'], note: string, bench: Prop[] = FLAT_BENCH): Pose => {
  // Palms across the handles: facing each other at the top, up and in at the bottom.
  for (const s of ['R', 'L'] as const) palmOnHandle(f, s, chestDir(f, HANDLE_TOP), chestDir(f, [1, 0, 1]));
  return f.pose(view, { note, props: [...bench, ...dumbbellsAlong(f, HANDLE_TOP)] });
};

const startF = flatLifter(flyArms(TOP_DIR, TOP_POLE, BEND, [0, 0, 1]));
const endF = flatLifter(flyArms(OPEN_DIR, OPEN_POLE, BEND, [-0.25, 0, 1]));
const start = make(startF, 'front', 'Top: arms up over the chest, dumbbells nearly touching, palms facing each other, elbows slightly bent.');
const end = make(endF, 'front', 'Bottom: arms open wide, upper arms about level with the bench, the same slight elbow bend, palms up and in.');

const deepWrong = make(
  flatLifter(flyArms([-0.8, -0.18, -0.58], OPEN_POLE, BEND, [-0.25, 0, 1])),
  'front',
  'Bottom: upper arms dropped well below the bench, shoulders stretched far back.',
);
const deepRight = make(endF, 'front', 'Bottom: upper arms about level with the bench, a comfortable stretch.');

const lockedWrong = make(
  flatLifter(flyArms(OPEN_DIR, OPEN_POLE, 0, [-0.25, 0, 1])),
  'front',
  'Bottom: elbows locked straight, dumbbells far out from the shoulders.',
);
const lockedRight = make(endF, 'front', 'Bottom: the same slight, fixed elbow bend (about 15-20°).');

const varInclineStart = make(
  inclineLifter(30, flyArms(TOP_DIR, TOP_POLE, BEND, [0, 0, 1])),
  'three-quarter',
  'Incline bench (about 30°), top: arms up over the upper chest, palms facing each other.',
  inclineBench(30),
);
const varIncline = make(
  inclineLifter(30, flyArms(OPEN_DIR, OPEN_POLE, BEND, [-0.25, 0, 1])),
  'three-quarter',
  'Incline bench (about 30°), bottom: arms open in the same arc relative to the torso.',
  inclineBench(30),
);

export default (): Record<string, Pose> => ({
  start,
  end,
  'too-deep-wrong': deepWrong,
  'too-deep-right': deepRight,
  'elbows-locked-wrong': lockedWrong,
  'elbows-locked-right': lockedRight,
  'var-incline-bench-start': varInclineStart,
  'var-incline-bench-end': varIncline,
});
