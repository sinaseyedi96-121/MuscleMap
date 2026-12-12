import type { Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, madd3, norm3, sub3, type Figure, type V3 } from '../fk3d';
import { hangArms, rowArms } from './barbell-bent-over-row';

/*
 * Chest-supported dumbbell row: lying face down on a bench inclined about 35°, chest on the pad, chin just over its
 * top end, on the balls of the feet on the floor behind. The pad is fixed (taken from the start pose) and shared by
 * every figure. Neutral grip (palms facing, dumbbell handles front to back).
 * Start: arms hanging straight down. End: dumbbells beside the lower ribs, elbows back close to the body, past the
 * torso line, shoulder blades squeezed.
 */
const PITCH = 55; // trunk about 35° above the floor
const PELVIS: V3 = [0, 86, 0];
const GRIP = 21;

interface Body {
  pitch?: number;
  spine?: [number, number, number];
  head?: number;
  protract?: number;
  elevate?: number;
}
function lying(b: Body): Figure {
  const f = figure({ pelvis: PELVIS, pitch: b.pitch ?? PITCH })
    .spine({ flex: b.spine ?? [0, 0, 0] })
    .head({ flex: b.head ?? 10 })
    .shoulder('both', { protract: b.protract ?? 0, elevate: b.elevate ?? 0 });
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    // On the balls of the feet: heel up, toes on the floor.
    f.legTo(side, [sgn * 15, 11, -34], { foot: [sgn * 0.1, -0.45, 0.9], pole: [sgn * 0.1, 0, 1] });
  }
  return f;
}

// Pad from the start pose: parallel to the pelvis→neck line, its surface on the chest.
const base = lying({});
const PAD = (() => {
  const pel = base.j('pelvis');
  const neck = base.j('neck');
  const axis = norm3(sub3(neck, pel));
  const front = norm3(add3(base.frame('chest').z, base.frame('pelvis').z));
  // Surface 12 cm in front of the spine line; centre line 4 cm deeper (pad thickness 8).
  const top = madd3(madd3(neck, axis, -4), front, 16);
  const bottom = madd3(madd3(pel, axis, -8), front, 16);
  return { top, bottom, axis, front };
})();
const BENCH: Prop[] = [
  { type: 'pad', from: PAD.bottom, to: PAD.top, thickness: 8, width: 28 },
  // Seat pad at the bottom of the incline, rails and legs.
  { type: 'frame', from: madd3(PAD.bottom, PAD.front, 4), to: [0, 2, PAD.bottom[2] + 6], width: 4 },
  { type: 'frame', from: madd3(madd3(PAD.top, PAD.axis, -20), PAD.front, 4), to: [0, 2, PAD.top[2] + 10], width: 4 },
  { type: 'frame', from: [0, 2, PAD.bottom[2] - 4], to: [0, 2, PAD.top[2] + 20], width: 5 },
];

const db = (axis: V3): Prop[] => (['R', 'L'] as const).map((s) => ({ type: 'dumbbell', at: { mid: [`wrist${s}`, `hand${s}`] }, axis }) as Prop);
/** Handles front to back: palms facing each other; handles across (elbows out): palms facing back toward the feet. */
const pose = (f: Figure, view: Pose['view'], note: string, axis: V3 = [0, 0, 1]): Pose =>
  f.palm('both', axis[0] !== 0 ? 'back' : 'in').pose(view, { note, props: [...BENCH, ...db(axis)] });

const startF = hangArms(lying({ protract: 4 }), GRIP, { pole: [-0.3, 0, -1] });
const ROW_POLE: V3 = [-0.25, 1, -0.7];
const endF = rowArms(lying({ protract: -14 }), GRIP, 30, 4, ROW_POLE);

const start = pose(startF, 'side', 'Start: chest on the incline pad, chin just over the top, arms hanging straight, palms facing each other.');
const end = pose(endF, 'side', 'End: dumbbells beside the lower ribs, elbows driven back past the torso, chest still on the pad.');

// Chest lifted off the pad: trunk raised and arched, head up.
const offWrong = pose(rowArms(lying({ pitch: 53, spine: [-8, -6, -2], head: -16, protract: -14 }), GRIP, 30, 4, ROW_POLE), 'side', 'End: chest lifted off the pad, lower back arched, head up.');
const offRight = pose(endF, 'side', 'End: chest on the pad at the top of the row.');

const craneWrong = pose(hangArms(lying({ protract: 4, head: -42 }), GRIP, { pole: [-0.3, 0, -1] }), 'side', 'Head lifted to look forward, neck bent sharply back.');
const craneRight = pose(startF, 'side', 'Neck in line with the spine, eyes down at the floor in front of the bench.');

const varOutStart = pose(
  hangArms(lying({ protract: 4 }), 25, { pole: [-1, 0, -0.3] }),
  'three-quarter',
  'Elbows out, start: arms hanging straight, handles across, palms facing the feet.',
  [1, 0, 0],
);
const varOutEnd = pose(
  rowArms(lying({ protract: -14 }), 25, 16, 4, [-1, 0.7, -0.1]),
  'three-quarter',
  'Elbows out, end: palms facing the feet, elbows about 80° from the torso, dumbbells beside the chest.',
  [1, 0, 0],
);

export default (): Record<string, Pose> => ({
  start,
  end,
  'chest-off-pad-wrong': offWrong,
  'chest-off-pad-right': offRight,
  'neck-craning-wrong': craneWrong,
  'neck-craning-right': craneRight,
  'var-elbows-out-start': varOutStart,
  'var-elbows-out-end': varOutEnd,
});
