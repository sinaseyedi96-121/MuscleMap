import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { cross3, dot3, figure, mul3, norm3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Dumbbell bench press on a flat bench (pad top at y = 44), lifter face up, head toward −z, feet flat on the floor,
 * knees about 90°. Shoulder blades back, moderate natural arch (same body as the barbell bench press reference).
 * Top: arms straight over the shoulders, dumbbells about shoulder-width apart, palms toward the feet.
 * Bottom: dumbbells beside the mid/lower chest, forearms vertical, upper arms about 50° from the torso.
 */
export const FLAT_BENCH: Prop[] = [
  { type: 'frame', from: [0, 36, -82], to: [0, 0, -82], width: 3 },
  { type: 'frame', from: [0, 36, 0], to: [0, 0, 0], width: 3 },
  { type: 'pad', from: [0, 40, -95], to: [0, 40, 12], thickness: 8, width: 28 },
];
const ANKLE_X = 22;
const ANKLE_Z = 38;
export const sgnOf = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);
export type Arms = (f: Figure) => void;

/** Lying face up on the flat bench; `bridge` lifts the hips into a big arch. */
export function flatLifter(arms: Arms, o: { bridge?: boolean } = {}): Figure {
  const f = figure({ pelvis: [0, 57, 0], pitch: -90 });
  if (o.bridge) f.spine({ flex: [10, -45.4, 11.9] }).head({ flex: 25 });
  else f.spine({ flex: [10.8, -18.6, -0.2] }).head({ flex: 10 });
  f.shoulder('both', { protract: -8 });
  if (o.bridge) f.at('neck', [0, 54.5, -53.6]);
  for (const s of ['R', 'L'] as const) {
    const sgn = sgnOf(s);
    f.legTo(s, [sgn * ANKLE_X, 7, ANKLE_Z], { foot: 'flat', toeOut: 15, pole: [sgn * 0.3, 1, 0.4] });
  }
  arms(f);
  return f;
}

/** Wrists on points (the function gets the side), elbows toward `pole` (pole x + = outward). Hand direction for the right side (x mirrored). */
export function wrists(at: (f: Figure, s: 'R' | 'L') => V3, pole: V3, hand: V3 = [0, 1, 0], only?: 'R' | 'L'): Arms {
  return (f) => {
    for (const s of ['R', 'L'] as const) {
      if (only && s !== only) continue;
      const sgn = sgnOf(s);
      f.armTo(s, at(f, s), { pole: [sgn * pole[0], pole[1], pole[2]], hand: [sgn === -1 ? hand[0] : -hand[0], hand[1], hand[2]] });
    }
  };
}

/** Dumbbells in both hands; `axis` = handle direction for the right hand (x mirrored for the left). */
export function dumbbells(axis: V3 = [1, 0, 0], sides: ('R' | 'L')[] = ['R', 'L']): Prop[] {
  return sides.map((s) => ({ type: 'dumbbell', at: { mid: [`wrist${s}`, `hand${s}`] }, axis: s === 'R' ? axis : [-axis[0], axis[1], axis[2]] }) as Prop);
}

/**
 * Palm across the dumbbell handle (handle × hand), on the side of `ref` (given for the right hand, x mirrored for the
 * left). Default ref: toward the feet and the midline.
 */
export function palmOnHandle(f: Figure, s: 'R' | 'L', axisR: V3, ref: V3 = [1, 0, 1]): void {
  const sg = sgnOf(s);
  const axis: V3 = s === 'R' ? axisR : [-axisR[0], axisR[1], axisR[2]];
  const r: V3 = s === 'R' ? ref : [-ref[0], ref[1], ref[2]];
  void sg;
  const hand = norm3(sub3(f.j(`hand${s}`), f.j(`wrist${s}`)));
  const p = norm3(cross3(axis, hand));
  f.palm(s, dot3(p, r) < 0 ? mul3(p, -1) : p);
}

// Top: straight arms over the shoulders. Bottom: beside the lower chest, forearms vertical.
const TOP = wrists((f, s) => {
  const sh = f.j(`shoulder${s}`);
  return [sh[0] + sgnOf(s) * 3, sh[1] + 57.2, sh[2] + 3];
}, [1, 0, 0.3]);
const bottom = (x = 41, y = 66, z = -31, pole: V3 = [1, -1, 0.5]) => wrists((_f, s) => [sgnOf(s) * x, y, z], pole);
const MIDWAY = wrists((f, s) => {
  const sh = f.j(`shoulder${s}`);
  return [sgnOf(s) * 38, sh[1] + 36, sh[2] + 8];
}, [1, -0.6, 0.4]);

const make = (f: Figure, view: Pose['view'], note: string, x: { axis?: V3; marks?: Mark[]; sides?: ('R' | 'L')[] } = {}): Pose => {
  for (const s of x.sides ?? (['R', 'L'] as const)) palmOnHandle(f, s, x.axis ?? [1, 0, 0]);
  return f.pose(view, { note, props: [...FLAT_BENCH, ...dumbbells(x.axis, x.sides)], marks: x.marks });
};

const startF = flatLifter(TOP);
const endF = flatLifter(bottom());
const start = make(startF, 'three-quarter', 'Top: arms straight over the shoulders, dumbbells about shoulder-width apart, palms toward the feet.');
const end = make(endF, 'three-quarter', 'Bottom: dumbbells beside the lower chest, forearms vertical, upper arms about 50° from the torso.');

// Elbow flare, from above at the bottom.
function flareAngle(f: Figure): number {
  const sh = f.j('shoulderL');
  const el = f.j('elbowL');
  return (Math.atan2(Math.abs(el[0] - sh[0]), el[2] - sh[2]) * 180) / Math.PI;
}
export const flareMark = (f: Figure): Mark[] => [
  { type: 'angle', at: 'shoulderL', a: 'elbowL', b: { joint: 'shoulderL', dz: 30 }, label: `${Math.round(flareAngle(f) / 5) * 5}°` },
];
const flaredF = flatLifter(bottom(47, 66, -47, [1, -0.25, 0]));
const flaredWrong = make(flaredF, 'top', 'Seen from above, bottom: upper arms straight out to the sides (about 90°), dumbbells level with the upper chest.', {
  marks: flareMark(flaredF),
});
const flaredRight = make(endF, 'top', 'Seen from above, bottom: upper arms about 50° from the torso, dumbbells beside the lower chest.', { marks: flareMark(endF) });

// Too deep: elbows sunk far below the bench top, upper arms behind the torso, dumbbells drifting outside the elbows.
const deepWrong = make(
  flatLifter(bottom(55, 48, -34, [1, -1.6, 0.4])),
  'side',
  'Bottom: elbows far below the bench top, upper arms pulled well behind the torso, dumbbells outside the elbows.',
);
const deepRight = make(endF, 'side', 'Bottom: upper arms only slightly below the torso line, dumbbells at chest height, wrists over the elbows.');

// Hips off the bench (side view, pressing up).
const hipsWrong = make(flatLifter(MIDWAY, { bridge: true }), 'side', 'Pressing with the hips lifted off the bench in a bridge, big arch from shoulders to knees.');
const hipsRight = make(flatLifter(MIDWAY), 'side', 'Pressing with the hips on the bench, a moderate natural arch, feet flat.');

// Variations.
// Neutral grip: same 3/4 view as the main animation, so the palms (facing each other) and the tucked elbows compare.
const neutralTopF = flatLifter(TOP);
const varNeutralStart = make(neutralTopF, 'three-quarter', 'Palms facing each other, top: arms straight over the shoulders, handles front to back.', { axis: [0, 0, 1] });
const neutralF = flatLifter(bottom(37, 66, -26, [0.55, -1, 0.9]));
const varNeutral = make(neutralF, 'three-quarter', 'Palms facing each other, bottom: handles front to back, upper arms closer to the torso (about 35°).', {
  axis: [0, 0, 1],
});
const benchHand = (f: Figure) => {
  f.armTo('L', [16.5, 42, -14], { pole: [1, 0.4, -0.6], hand: [0, -1, 0.3] });
  f.palm('L', 'in'); // fingers around the edge of the pad
};
const oneArmTopF = flatLifter((f) => {
  TOP(f);
  benchHand(f);
});
const varOneArmStart = make(oneArmTopF, 'three-quarter', 'One arm, top: right dumbbell pressed straight up over the shoulder, left hand holding the side of the bench.', {
  sides: ['R'],
});
const oneArmF = flatLifter((f) => {
  bottom()(f);
  benchHand(f);
});
const varOneArm = make(oneArmF, 'three-quarter', 'One arm: right dumbbell at the bottom, left hand holding the side of the bench, torso flat and square.', {
  sides: ['R'],
});

export default (): Record<string, Pose> => ({
  start,
  end,
  'elbows-flared-wrong': flaredWrong,
  'elbows-flared-right': flaredRight,
  'too-deep-wrong': deepWrong,
  'too-deep-right': deepRight,
  'hips-off-bench-wrong': hipsWrong,
  'hips-off-bench-right': hipsRight,
  'var-neutral-grip-start': varNeutralStart,
  'var-neutral-grip-end': varNeutral,
  'var-one-arm-start': varOneArmStart,
  'var-one-arm-end': varOneArm,
});
