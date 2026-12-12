import type { Pose, Prop } from '../../../src/schema/pose';
import { figure, madd3, type Figure, type V3 } from '../fk3d';
import { palmOnHandle } from './dumbbell-bench-press';

/*
 * Bent-over dumbbell rear-delt fly. Feet hip-width, knees slightly bent, hinged at the hips until the flat torso is
 * about 18° above horizontal (figure pitch 72), neck neutral. Start: arms hanging straight down under the shoulders,
 * palms facing each other, elbows slightly bent. End: arms raised out to the sides, about 90° from the torso and level
 * with it (parallel to the floor), the same slight elbow bend. Arm angles are in the trunk frame, so "out to the side"
 * stays level whatever the hinge.
 */
interface Hinge {
  pitch?: number;
  flex?: [number, number, number];
  pelvis?: V3;
  head?: number;
}
function hinger(h: Hinge = {}): Figure {
  const f = figure({ pelvis: h.pelvis ?? [0, 89.5, -20], pitch: h.pitch ?? 72 })
    .spine({ flex: h.flex ?? [0, 0, 0] })
    .head({ flex: h.head ?? -18 })
    .shoulder('both', { protract: 0 })
    // Knees bent slightly forward over the toes (the default pole follows the hinged pelvis and would bow them out).
    .legTo('R', [-12, 7, 0], { foot: 'flat', toeOut: 8, pole: [-0.15, 0, 1] })
    .legTo('L', [12, 7, 0], { foot: 'flat', toeOut: 8, pole: [0.15, 0, 1] });
  return f;
}
/** Arms hanging straight down (world) under the shoulders, elbows slightly bent. */
function hang(f: Figure, out = -3): Figure {
  for (const s of ['R', 'L'] as const) {
    const sgn = s === 'R' ? -1 : 1;
    const sh = f.j(`shoulder${s}`);
    const dy = Math.sqrt(57.5 ** 2 - out * out - 4);
    f.armTo(s, [sh[0] + sgn * out, sh[1] - dy, sh[2] + 2], { pole: [sgn, 0, -0.4], hand: [0, -1, 0] });
  }
  return f;
}
const OUT = { elev: 90, plane: 0, elbow: 15, rot: 0 };

/** Dumbbells: handles along the trunk's long axis (palms facing each other at the bottom, toward the feet at the top). */
function dumbbells(f: Figure, axis?: V3): Prop[] {
  const a = axis ?? f.frame('chest').y;
  return (['R', 'L'] as const).map((s) => ({ type: 'dumbbell', at: { mid: [`wrist${s}`, `hand${s}`] }, axis: a }) as Prop);
}
const make = (f: Figure, view: Pose['view'], note: string, extra: Prop[] = [], axis?: V3): Pose => {
  // Palms across the handles: facing each other while the arms hang, toward the floor at the top.
  for (const s of ['R', 'L'] as const) palmOnHandle(f, s, axis ?? f.frame('chest').y, [1, -1, 0]);
  return f.pose(view, { note, props: [...extra, ...dumbbells(f, axis)] });
};

const startF = hang(hinger());
const endF = hinger().arm('both', OUT);
const start = make(startF, 'front', 'Start: hinged forward with a flat back, torso a little above horizontal, arms hanging under the shoulders, palms facing each other.', [], [0, 0, 1]);
const end = make(endF, 'front', 'Top: arms raised out to the sides, level with the torso, elbows slightly bent, torso still.');

// Rounded lower back (start).
const roundWrong = make(
  hang(hinger({ pitch: 48, flex: [26, 16, 8], pelvis: [0, 86, -14], head: -22 })),
  'side',
  'Start: lower back clearly rounded, hips tucked under.',
  [],
  [0, 0, 1],
);
const roundRight = make(startF, 'side', 'Start: flat back, hips pushed back.', [], [0, 0, 1]);

// Torso jerking up (end): torso lifted to about 45° as the arms rise.
const swingWrong = make(hinger({ pitch: 45, pelvis: [0, 87, -13], head: -10 }).arm('both', OUT), 'side', 'Top: torso jerked up to about 45° above horizontal as the arms rise.');
const swingRight = make(endF, 'side', 'Top: torso still near horizontal, only the arms moved.');

// ---- variations (end)
const FLAT_BENCH: Prop[] = [
  { type: 'pad', from: [0, 40, -42], to: [0, 40, 16], thickness: 8, width: 28 },
  { type: 'frame', from: [0, 36, -30], to: [0, 0, -30], width: 3 },
  { type: 'frame', from: [0, 36, 4], to: [0, 0, 4], width: 3 },
];
const seatedBody = () =>
  figure({ pelvis: [0, 53, -8], pitch: 48 })
    .spine({ flex: [6, 6, 4] })
    .head({ flex: -18 })
    .legTo('R', [-18, 7, 40], { foot: 'flat', toeOut: 10, pole: [-0.2, 1, 0.5] })
    .legTo('L', [18, 7, 40], { foot: 'flat', toeOut: 10, pole: [0.2, 1, 0.5] });
const seatedF = seatedBody().arm('both', OUT);
// Start: arms hanging down outside the knees.
const varSeatedStart = make(hang(seatedBody(), 12), 'three-quarter', 'Seated on the end of a bench, start: chest leaning down toward the thighs, dumbbells hanging outside the lower legs, palms in.', FLAT_BENCH, [0, 0, 1]);
const varSeated = make(seatedF, 'three-quarter', 'Seated on the end of a bench, top: chest leaning down toward the thighs, arms raised out to the sides.', FLAT_BENCH);

// Chest on a 30° incline bench, feet on the floor.
const chestBody = () =>
  figure({ pelvis: [0, 82, 0], pitch: 60 })
    .spine({ flex: [0, 2, 0] })
    .head({ flex: -12 })
    .legTo('R', [-14, 7, -34], { foot: 'flat', toeOut: 8 })
    .legTo('L', [14, 7, -34], { foot: 'flat', toeOut: 8 });
const chestF = chestBody().arm('both', OUT);
const padFrame = chestF.frame('pelvis');
const pad = (t: number): V3 => madd3(madd3(padFrame.o, padFrame.z, 15), padFrame.y, t);
const INCLINE: Prop[] = [
  { type: 'pad', from: pad(-14), to: pad(62), thickness: 8, width: 30 },
  { type: 'frame', from: pad(5), to: [0, 2, pad(5)[2]], width: 4 },
  { type: 'frame', from: pad(50), to: [0, 2, pad(50)[2]], width: 4 },
  { type: 'frame', from: [0, 2, pad(5)[2] - 10], to: [0, 2, pad(50)[2] + 10], width: 4 },
];
const varChestStart = make(hang(chestBody(), 4), 'three-quarter', 'Chest on a 30° incline bench, start: arms hanging straight down beside the bench, palms in.', INCLINE, [0, 0, 1]);
const varChest = make(chestF, 'three-quarter', 'Chest on a 30° incline bench, top: feet on the floor, arms raised out to the sides.', INCLINE);

// Elbows swept back toward the hips, about 45° from the torso.
const varBack = make(hinger().arm('both', { elev: 45, plane: 0, elbow: 15, rot: 0 }), 'top', 'Seen from above, top: elbows swept back toward the hips, about 45° from the torso.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'rounded-back-wrong': roundWrong,
  'rounded-back-right': roundRight,
  'torso-swinging-wrong': swingWrong,
  'torso-swinging-right': swingRight,
  'var-seated-bent-over-start': varSeatedStart,
  'var-seated-bent-over-end': varSeated,
  'var-chest-supported-start': varChestStart,
  'var-chest-supported-end': varChest,
  'var-arms-angled-back-end': varBack,
});
