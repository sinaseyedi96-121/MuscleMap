import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, madd3, type Figure, type V3 } from '../fk3d';

/*
 * Lateral lunge to the right, one dumbbell held vertically against the chest (goblet hold). The left foot stays flat
 * at x = 11; the right foot steps out to x = −STEP and lands flat. At the bottom the hips sit back over the right heel,
 * the right knee tracks over its toes and the left leg is straight.
 */
const DEG = Math.PI / 180;
const LEFT_X = 11;
const STEP = 80;

interface Setup {
  /** Pelvis [x, y, z]. */
  pelvis: V3;
  pitch?: number;
  spine?: [number, number, number];
  side?: [number, number, number];
  head?: number;
  /** Right ankle. */
  right: V3;
  leftX?: number;
  toeOut?: number;
  knee?: 'in';
  /** Right heel lifted this high. */
  heel?: number;
  /** Left foot rolled onto its heel, toes up (Cossack). */
  toesUp?: boolean;
}

function build(s: Setup): Figure {
  const f = figure({ pelvis: s.pelvis, pitch: s.pitch ?? 1 })
    .spine({ flex: s.spine ?? [0, 0, 0], side: s.side ?? [0, 0, 0] })
    .head({ flex: s.head ?? 0 });
  const out = (s.toeOut ?? 10) * DEG;
  const toe: V3 = [-Math.sin(out), 0, Math.cos(out)];
  const r = s.right;
  const ankle: V3 = s.heel ? [r[0], r[1] + s.heel, r[2] + 2] : r;
  const h = Math.sqrt(19.5 * 19.5 - (ankle[1] - 2.5) ** 2);
  f.legTo('R', ankle, {
    foot: s.heel || r[1] > 7 ? [toe[0] * h, r[1] > 7 && !s.heel ? -4 : 2.5 - ankle[1], toe[2] * h] : 'flat',
    toeOut: s.toeOut ?? 10,
    pole: s.knee === 'in' ? [0.75, 0, 1] : toe,
  });
  const left: V3 = [s.leftX ?? LEFT_X, s.toesUp ? 8 : 7, 0];
  f.legTo('L', left, { foot: s.toesUp ? [0.62, 0.7, 0.45] : 'flat', toeOut: 8, pole: [0.1, 0.1, 1] });
  // Goblet hold: hands under the top head of the vertical dumbbell, elbows down.
  const db = centre(f);
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    f.armTo(side, add3(db, [sgn * 6.5, 1.5, 0.5]), { pole: [sgn * 0.35, -1, 0.1], hand: [-sgn * 0.45, 0.85, 0.25] });
  }
  return f.palm('both', 'in');
}

/** Dumbbell centre: 15 cm below the base of the neck, in front of the breastbone. */
function centre(f: Figure): V3 {
  const c = f.frame('chest');
  return madd3(madd3(c.o, c.y, -15), c.z, 17.5);
}

const pose = (s: Setup, view: Pose['view'], note: string, marks?: Mark[]): Pose => {
  const f = build(s);
  const db: Prop = { type: 'dumbbell', at: centre(f), axis: f.frame('chest').y };
  return f.pose(view, { note, props: [db], marks });
};

const FOOT: V3 = [-STEP, 7, 0];
const START: Setup = { pelvis: [0, 93.3, 0], right: [-11, 7, 0] };
const MID: Setup = { pelvis: [-22, 86, -7], pitch: 14, head: -5, right: [-62, 13, 0] };
const END: Setup = { pelvis: [-61, 57, -25], pitch: 38, head: -18, right: FOOT };

const start = pose(START, 'front', 'Start: standing tall, feet under the hips, dumbbell held at the chest.');
const mid = pose(MID, 'front', 'Stepping out to the right, hips starting to move back.');
const end = pose(END, 'front', 'Bottom: hips back over the right foot, right knee over the toes, left leg straight, both feet flat.');

const caveWrong = pose({ ...END, knee: 'in' }, 'front', 'Bottom: the bent knee dropping inward, inside the foot.', [{ type: 'arrow', from: { joint: 'kneeR', dx: -22 }, to: { joint: 'kneeR', dx: -8 } }]);
const caveRight = pose(END, 'front', 'Bottom: the bent knee in line with the toes.');
const heelWrong = pose({ ...END, pelvis: [-61, 57, -8], pitch: 10, head: 0, heel: 7 }, 'side', 'Bottom: hips not sent back, weight on the toes, heel off the floor.');
const heelRight = pose(END, 'side', 'Bottom: hips sent back, whole foot flat.');
const roundWrong = pose({ ...END, pitch: 24, spine: [20, 22, 14], head: 10 }, 'side', 'Bottom: back rounded and chest dropped.');
const roundRight = pose(END, 'side', 'Bottom: hips folded, back flat, chest proud.');

// Feet stay planted wide; only the hips travel.
const plantedStart = pose({ pelvis: [-(STEP - LEFT_X) / 2, 80.5, -2], pitch: 4, right: FOOT }, 'front', 'Feet planted wide, start: hips in the middle, both legs straight.');
// Cossack: wider still and much deeper, the straight leg's toes turned up.
const CW = { right: [-86, 7, 0] as V3, leftX: 13 };
const cossackStart = pose({ pelvis: [-36.5, 79, -2], pitch: 4, ...CW, toeOut: 25 }, 'front', 'Cossack squat, start: feet very wide, both legs straight.');
const cossackEnd = pose({ pelvis: [-66, 33, -23], pitch: 34, spine: [4, 4, 0], head: -14, ...CW, toeOut: 25, toesUp: true }, 'front', 'Cossack squat, bottom: hips well below the knee, straight leg on its heel, toes up.');

export default (): Record<string, Pose> => ({
  start,
  mid,
  end,
  'knee-caving-wrong': caveWrong,
  'knee-caving-right': caveRight,
  'heel-lifting-wrong': heelWrong,
  'heel-lifting-right': heelRight,
  'rounded-back-wrong': roundWrong,
  'rounded-back-right': roundRight,
  'var-feet-planted-start': plantedStart,
  'var-feet-planted-end': end,
  'var-cossack-start': cossackStart,
  'var-cossack-end': cossackEnd,
});
