import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, madd3, type Figure, type V3 } from '../fk3d';

/*
 * Goblet squat: one dumbbell held vertically against the chest, both palms cupping the underside of its top head,
 * elbows pointing down. Feet about shoulder-width, toes out ~20°, knees tracking over the toes. The whole-body lean
 * (pitch) of every pose is solved so the centre of mass of a 75 kg lifter plus a 20 kg dumbbell (Winter's segment
 * fractions) sits over the middle of the foot.
 */
const DEG = Math.PI / 180;
const MIDFOOT = 6;
const STANCE = 17;
const TOE_OUT = 20;
const BODY = 75;
const DB_KG = 20;

interface Setup {
  pelvis: [number, number];
  spine?: [number, number, number];
  head?: number;
  /** Dumbbell centre in the chest frame: `down` cm below the base of the neck, `out` cm in front of the spine. */
  hold?: { down: number; out: number };
  knees?: 'in';
  stance?: number;
  toeOut?: number;
  /** Heels on a plate this high (cm). */
  heel?: number;
}
const CHEST = { down: 15, out: 17.5 };

function dbCentre(f: Figure, s: Setup): V3 {
  const c = f.frame('chest');
  const h = s.hold ?? CHEST;
  return madd3(madd3(c.o, c.y, -h.down), c.z, h.out);
}

function build(s: Setup, pitch: number): Figure {
  const stance = s.stance ?? STANCE;
  const toeOut = s.toeOut ?? TOE_OUT;
  const f = figure({ pelvis: [0, s.pelvis[0], s.pelvis[1]], pitch })
    .spine({ flex: s.spine ?? [0, 2, 0] })
    .head({ flex: s.head ?? 0 });
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const toe: V3 = [sgn * Math.sin(toeOut * DEG), 0, Math.cos(toeOut * DEG)];
    const pole: V3 = s.knees === 'in' ? [-sgn * 0.09, 0, 1] : toe;
    const heel = s.heel ?? 0;
    const ankle: V3 = [sgn * stance, 7 + heel, 0];
    let foot: V3 | 'flat' = 'flat';
    if (heel) {
      // Heel raised on a plate, toe tip on the floor.
      const dy = 2.5 - ankle[1];
      const h = Math.sqrt(19.5 * 19.5 - dy * dy);
      foot = [toe[0] * h, dy, toe[2] * h];
    }
    f.legTo(side, ankle, { pole, foot, toeOut });
  }
  // Hands under the top head of the vertical dumbbell, elbows down and a little out.
  const db = dbCentre(f, s);
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    f.armTo(side, add3(db, [sgn * 6.5, 1.5, 0.5]), { pole: [sgn * 0.35, -1, 0.1], hand: [-sgn * 0.45, 0.85, 0.25] });
  }
  // Palms cupped against the underside of the top head, facing in toward the dumbbell.
  f.palm('both', 'in');
  return f;
}

/** Centre of mass (fore-aft z) of lifter + dumbbell. */
function comZ(f: Figure, s: Setup): number {
  const j = f.joints();
  const mid = (a: V3, b: V3, t = 0.5) => a[2] + (b[2] - a[2]) * t;
  const parts: [number, number][] = [
    [0.081, j.head[2]],
    [0.497, mid(j.pelvis, j.neck)],
  ];
  for (const k of ['R', 'L'] as const) {
    parts.push(
      [0.028, mid(j[`shoulder${k}`], j[`elbow${k}`], 0.436)],
      [0.016, mid(j[`elbow${k}`], j[`wrist${k}`], 0.43)],
      [0.006, j[`hand${k}`][2]],
      [0.1, mid(j[`hip${k}`], j[`knee${k}`], 0.433)],
      [0.0465, mid(j[`knee${k}`], j[`ankle${k}`], 0.433)],
      [0.0145, mid(j[`ankle${k}`], j[`toe${k}`])],
    );
  }
  let m = DB_KG;
  let z = DB_KG * dbCentre(f, s)[2];
  for (const [w, p] of parts) {
    m += w * BODY;
    z += w * BODY * p;
  }
  return z / m;
}

function solve(s: Setup): Figure {
  let lo = -20;
  let hi = 70;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (comZ(build(s, m), s) > MIDFOOT) hi = m;
    else lo = m;
  }
  return build(s, (lo + hi) / 2);
}

const dumbbell = (f: Figure, s: Setup): Prop => ({ type: 'dumbbell', at: dbCentre(f, s), axis: [0, 1, 0] });
const pose = (f: Figure, s: Setup, view: Pose['view'], note: string, x: { marks?: Mark[]; props?: Prop[] } = {}): Pose =>
  f.pose(view, { note, props: [dumbbell(f, s), ...(x.props ?? [])], marks: x.marks });

const STAND: Setup = { pelvis: [93.6, -1], spine: [0, 2, 0], head: 0 };
const BOTTOM: Setup = { pelvis: [45, -13], spine: [-2, 2, 2], head: -14 };

const start = pose(solve(STAND), STAND, 'side', 'Standing tall, dumbbell held vertically against the chest, elbows down.');
const endF = solve(BOTTOM);
const end = pose(endF, BOTTOM, 'side', 'Bottom: deep squat, chest up, elbows inside the knees, whole foot flat.');

// Chest dropping: trunk folded toward the thighs, back rounded, the dumbbell sagging away from the chest.
const SLUMP: Setup = { ...BOTTOM, spine: [18, 20, 18], head: 6, hold: { down: 20, out: 19.5 } };
const dropWrong = pose(solve(SLUMP), SLUMP, 'side', 'Bottom: chest dropped toward the thighs, back rounded.');
const dropRight = pose(endF, BOTTOM, 'side', 'Bottom: chest up, neutral spine, weight held against the chest.');

// Knees caving (front view, coming up from the bottom) vs tracking over the toes.
const MID: Setup = { pelvis: [62, -10], spine: [-2, 2, 2], head: -8 };
const CAVE: Setup = { ...MID, knees: 'in' };
const caveWrong = pose(solve(CAVE), CAVE, 'front', 'Coming up, knees collapsing inward past the feet.', {
  marks: [
    { type: 'arrow', from: { joint: 'kneeR', dx: -22 }, to: { joint: 'kneeR', dx: -7 } },
    { type: 'arrow', from: { joint: 'kneeL', dx: 22 }, to: { joint: 'kneeL', dx: 7 } },
  ],
});
const caveRight = pose(solve(MID), MID, 'front', 'Coming up, knees tracking in line with the toes.');

// ---- variations (each a looping rep: standing -> bottom)
const varNormalStart = pose(solve(STAND), STAND, 'front', 'Shoulder-width stance, standing: toes turned out a little.');
const varNormal = pose(endF, BOTTOM, 'front', 'Shoulder-width stance, bottom: knees out over the toes, elbows inside the knees.');
const WIDE_STAND: Setup = { ...STAND, pelvis: [90.5, -1], stance: 26, toeOut: 30 };
const varWideStart = pose(solve(WIDE_STAND), WIDE_STAND, 'front', 'Wide stance, standing: feet about 1.5 times shoulder width, toes out.');
const WIDE: Setup = { ...BOTTOM, pelvis: [48, -10], stance: 26, toeOut: 30 };
const varWide = pose(solve(WIDE), WIDE, 'front', 'Wide stance, bottom: feet about 1.5 times shoulder width, toes out about 30°, knees over the toes.');
const HEEL: Setup = { ...BOTTOM, pelvis: [46, -8], spine: [-3, 1, 2], heel: 4 };
const heelPlates: Prop[] = [-1, 1].map((sgn) => ({ type: 'box', at: [sgn * (STANCE + 1), 0, -3], size: [12, 4, 11] }) as Prop);
const HEEL_STAND: Setup = { ...STAND, pelvis: [96, -1], heel: 4 };
const varHeelsStart = pose(solve(HEEL_STAND), HEEL_STAND, 'side', 'Heels raised on small plates, standing tall.', { props: heelPlates });
const varHeels = pose(solve(HEEL), HEEL, 'side', 'Heels raised on small plates (about 4 cm), bottom: knees further forward, torso more upright.', { props: heelPlates });

export default (): Record<string, Pose> => ({
  start,
  end,
  'knees-caving-wrong': caveWrong,
  'knees-caving-right': caveRight,
  'chest-dropping-wrong': dropWrong,
  'chest-dropping-right': dropRight,
  'var-normal-stance-start': varNormalStart,
  'var-normal-stance-end': varNormal,
  'var-wide-stance-start': varWideStart,
  'var-wide-stance-end': varWide,
  'var-heels-raised-start': varHeelsStart,
  'var-heels-raised-end': varHeels,
});
