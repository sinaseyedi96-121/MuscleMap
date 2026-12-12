import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, madd3, type Figure, type V3 } from '../fk3d';

/*
 * High-bar back squat. Feet a little wider than the hips, toes turned out ~20°, knees tracking over the toes.
 * The bar rests on the upper back (traps): 8 cm behind the spine line at the base of the neck, 1 cm below it.
 * Every pose solves the forward lean of the whole torso so the bar sits over the middle of the foot (z ≈ 6),
 * except where the fault moves it. Hands just outside the shoulders (wrists 40 cm from the middle), elbows down/back.
 */
const DEG = Math.PI / 180;
const MIDFOOT = 6;
const STANCE = 15; // ankle x
const TOE_OUT = 20;
const GRIP = 40;

interface Setup {
  /** Pelvis (hip-joint centre) height and fore-aft position. */
  pelvis: [number, number];
  spine?: [number, number, number];
  head?: number;
  /** Where the bar should end up over the foot (z). */
  barZ?: number;
  /** High bar (default) or low bar (across the rear delts). */
  low?: boolean;
  ankle?: V3;
  /** Toe tip target height for raised heels. */
  heelsUp?: boolean;
  /** Knee direction: 'out' over the toes (default), 'in' caving, or a stance override. */
  knees?: 'out' | 'in';
  stance?: number;
  toeOut?: number;
}

/** Bar centre on the back for a figure. */
function barOf(f: Figure, low = false): V3 {
  const c = f.frame('chest');
  return low ? madd3(madd3(c.o, c.y, -7), c.z, -10.5) : madd3(madd3(c.o, c.y, -1), c.z, -8);
}

function build(s: Setup, pitch: number): Figure {
  const stance = s.stance ?? STANCE;
  const toeOut = s.toeOut ?? TOE_OUT;
  const f = figure({ pelvis: [0, s.pelvis[0], s.pelvis[1]], pitch }).spine({ flex: s.spine ?? [0, 0, 0] }).head({ flex: s.head ?? 0 });
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const ankle: V3 = s.ankle ? [sgn * Math.abs(s.ankle[0]), s.ankle[1], s.ankle[2]] : [sgn * stance, 7, 0];
    // Knees point over the toes; caving: pointing in, toward the other knee.
    const toe: V3 = [sgn * Math.sin(toeOut * DEG), 0, Math.cos(toeOut * DEG)];
    const pole: V3 = s.knees === 'in' ? [-sgn * 0.3, 0, 1] : toe;
    let foot: V3 | 'flat' = 'flat';
    if (s.heelsUp) {
      // Up on the balls of the feet: toe tip on the floor, 20° steeper than flat.
      const h = Math.sqrt(19.5 * 19.5 - (ankle[1] - 2.5) ** 2);
      foot = [toe[0] * h, 2.5 - ankle[1], toe[2] * h];
    }
    f.legTo(side, ankle, { pole, foot, toeOut });
  }
  const bar = barOf(f, s.low);
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const c = f.frame('chest');
    f.armTo(side, [sgn * GRIP, bar[1] - 4, bar[2] - 1], { pole: add3([sgn * 0.3, 0, 0], madd3([0, 0, 0], c.y, -1)), hand: c.y });
  }
  // Overhand grip on the bar behind the neck: palms face forward, thumbs around the bar.
  f.palm('both', 'forward');
  return f;
}

/** Whole-torso lean (pitch) that puts the bar over `barZ`. */
function solve(s: Setup): Figure {
  let lo = -20;
  let hi = 80;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (barOf(build(s, m), s.low)[2] < (s.barZ ?? MIDFOOT)) lo = m;
    else hi = m;
  }
  return build(s, (lo + hi) / 2);
}

const bar = (): Prop => ({ type: 'barbell', at: { mid: ['wristR', 'handR', 'wristL', 'handL'] }, plates: 'large' });
const pose = (f: Figure, view: Pose['view'], note: string, marks?: Mark[]): Pose => f.pose(view, { note, props: [bar()], marks });

const STAND: Setup = { pelvis: [92.2, -1.5], spine: [0, 0, 0], head: 0 };
const BOTTOM: Setup = { pelvis: [50, -20], spine: [-6, 0, 2], head: -14 };

const start = pose(solve(STAND), 'side', 'Standing tall, bar on the upper back over the middle of the foot.');
const endF = solve(BOTTOM);
const end = pose(endF, 'side', 'Bottom: hip crease about level with the knees, chest up, whole foot flat, knees over the toes.');

// Rounded back: pelvis tucked under, lower back rounded, chest dropping; the bar drifts toward the toes.
const roundWrong = pose(solve({ ...BOTTOM, spine: [24, 16, 12], head: 8, barZ: 12 }), 'side', 'Bottom: lower back clearly rounded, chest dropping.');
const roundRight = pose(endF, 'side', 'Bottom: neutral spine, chest up, at a depth you can control.');

// Heels lifting: up on the balls of the feet, knees shoved forward, weight (bar) over the toes.
const heelWrong = pose(
  solve({ ...BOTTOM, pelvis: [53, -10], ankle: [STANCE, 14, 4], heelsUp: true, barZ: 14 }),
  'side',
  'Bottom: heels off the floor, weight on the toes, knees pushed far forward.',
);
const heelRight = pose(endF, 'side', 'Bottom: whole foot flat, weight over mid-foot, knees forward over the toes.');

// Knees caving in (front view, coming up from the bottom) vs tracking over the toes.
const MID: Setup = { pelvis: [66, -14], spine: [-4, 0, 2], head: -10 };
const caveWrong = pose(solve({ ...MID, knees: 'in' }), 'front', 'Coming up from the bottom, knees collapsing inward past the feet.', [
  { type: 'arrow', from: { joint: 'kneeR', dx: -22 }, to: { joint: 'kneeR', dx: -7 } },
  { type: 'arrow', from: { joint: 'kneeL', dx: 22 }, to: { joint: 'kneeL', dx: 7 } },
]);
const caveRight = pose(solve(MID), 'front', 'Coming up, knees tracking in line with the toes.');

// ---- variations (each a looping rep: standing -> bottom)
const varLowBarStart = pose(solve({ ...STAND, low: true }), 'side', 'Low bar, standing: bar across the rear delts, a few centimetres lower than high bar.');
const varLowBar = pose(
  solve({ ...BOTTOM, pelvis: [52, -27], low: true }),
  'side',
  'Low bar, bottom: bar across the rear delts, more forward lean, hips further back, knees less far forward.',
);
// Stance: both stance cards in the front view so the width compares at a glance.
const varNormalStart = pose(solve(STAND), 'front', 'Hip- to shoulder-width stance, standing: toes turned out a little.');
const varNormal = pose(endF, 'front', 'Hip- to shoulder-width stance, bottom: knees out over the toes.');
const varWideStart = pose(solve({ ...STAND, pelvis: [88.5, -1.5], stance: 27, toeOut: 38 }), 'front', 'Wide stance, standing: feet about 1.5-2 times shoulder width, toes turned out.');
const varWide = pose(
  solve({ ...BOTTOM, pelvis: [52, -14], stance: 27, toeOut: 38 }),
  'front',
  'Wide stance, bottom: feet about 1.5-2 times shoulder width, toes turned out ~35-40°, knees out over the toes.',
);
const startF = solve(STAND);
const varHalfStart = pose(startF, 'side', 'Standing tall before the half squat.');
const varHalf = pose(solve({ pelvis: [70, -17], spine: [-4, 0, 2], head: -8 }), 'side', 'Half squat, bottom: knees bent to about 90°, thighs well above parallel.');

const varFullStart = pose(startF, 'side', 'Standing tall before the full-depth squat.');
const varFull = pose(solve({ pelvis: [43, -20], spine: [-4, 0, 3], head: -16 }), 'side', 'Full depth, bottom: hip crease below the top of the knees, chest up, heels down.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'knees-caving-wrong': caveWrong,
  'knees-caving-right': caveRight,
  'rounded-back-wrong': roundWrong,
  'rounded-back-right': roundRight,
  'heels-lifting-wrong': heelWrong,
  'heels-lifting-right': heelRight,
  'var-low-bar-start': varLowBarStart,
  'var-low-bar-end': varLowBar,
  'var-normal-stance-start': varNormalStart,
  'var-normal-stance-end': varNormal,
  'var-wide-stance-start': varWideStart,
  'var-wide-stance-end': varWide,
  'var-half-squat-start': varHalfStart,
  'var-half-squat-end': varHalf,
  'var-full-squat-start': varFullStart,
  'var-full-squat-end': varFull,
});
