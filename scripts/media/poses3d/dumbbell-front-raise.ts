import type { Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure, type V3 } from '../fk3d';
import { palmOnHandle } from './dumbbell-bench-press';

/*
 * Dumbbell front raise, both arms. Standing tall, feet hip-width, soft knees. Start: dumbbells in front of the thighs,
 * palms facing the thighs (handles across), elbows slightly bent. Top: arms straight forward at shoulder height,
 * palms down. Thumbs-up variation: handles upright (palms facing each other).
 */
interface Stand {
  pelvis?: V3;
  pitch?: number;
  flex?: [number, number, number];
  head?: number;
  elevate?: number;
}
function stander(s: Stand = {}): Figure {
  return figure({ pelvis: s.pelvis ?? [0, 92.4, -0.5], pitch: s.pitch ?? 1 })
    .spine({ flex: s.flex ?? [0, 0, 0] })
    .head({ flex: s.head ?? -3 })
    .shoulder('both', { elevate: s.elevate ?? 0 })
    .legTo('R', [-12, 7, 0], { foot: 'flat' })
    .legTo('L', [12, 7, 0], { foot: 'flat' });
}
const DOWN = { elev: 14, plane: 88, elbow: 10, rot: 20 };
const TOP = { elev: 88, plane: 86, elbow: 8, rot: 0 };

const dumbbells = (axis: V3 = [1, 0, 0]): Prop[] =>
  (['R', 'L'] as const).map((s) => ({ type: 'dumbbell', at: { mid: [`wrist${s}`, `hand${s}`] }, axis }) as Prop);
const make = (f: Figure, view: Pose['view'], note: string, x: { axis?: V3; extra?: Prop[] } = {}): Pose => {
  // Palms across the handles: toward the thighs at the start and down at the top, or toward each other (thumbs up).
  for (const s of ['R', 'L'] as const) palmOnHandle(f, s, x.axis ?? [1, 0, 0], [1, -1, -1]);
  return f.pose(view, { note, props: [...(x.extra ?? []), ...dumbbells(x.axis)] });
};

const startF = stander().arm('both', DOWN);
const endF = stander().arm('both', TOP);
const start = make(startF, 'side', 'Start: standing tall, dumbbells in front of the thighs, palms facing the thighs, elbows slightly bent.');
const end = make(endF, 'side', 'Top: both arms raised straight forward to shoulder height, palms down, torso upright.');

// Swinging: leaning back with the hips pushed forward, lower back arched.
const swingWrong = make(
  stander({ pelvis: [0, 91.8, 5], pitch: -6, flex: [-10, -4, -1], head: 4 }).arm('both', { ...TOP, elev: 68 }),
  'side',
  'Top: torso leaning back about 15-20°, hips pushed forward, lower back arched.',
);
const swingRight = make(endF, 'side', 'Top: torso upright and still, dumbbells at shoulder height.');

// Shrugging at the top (front view).
const shrugWrong = make(stander({ elevate: 26 }).arm('both', TOP), 'front', 'Top: shoulders hiked up toward the ears.');
const shrugRight = make(stander({ elevate: -4 }).arm('both', TOP), 'front', 'Top: shoulders down, arms at shoulder height.');

// Variations (top).
const varThumbsStart = make(stander().arm('both', { ...DOWN, plane: 70, rot: 0 }), 'three-quarter', 'Thumbs up, start: dumbbells beside the front of the thighs, palms facing each other, handles pointing forward.', {
  axis: [0, 0, 1],
});
const varThumbs = make(stander().arm('both', { ...TOP, rot: -10 }), 'three-quarter', 'Thumbs up, top: palms facing each other, handles upright, arms at shoulder height.', { axis: [0, 1, 0] });

const BENCH: Prop[] = [
  { type: 'pad', from: [0, 40, -42], to: [0, 40, 16], thickness: 8, width: 28 },
  { type: 'frame', from: [0, 36, -30], to: [0, 0, -30], width: 3 },
  { type: 'frame', from: [0, 36, 4], to: [0, 0, 4], width: 3 },
];
const seated = (arms: typeof TOP) =>
  figure({ pelvis: [0, 53, -6], pitch: 2 })
    .spine({ flex: 1 })
    .head({ flex: -3 })
    .arm('both', arms)
    .legTo('R', [-15, 7, 38], { foot: 'flat', toeOut: 12 })
    .legTo('L', [15, 7, 38], { foot: 'flat', toeOut: 12 });
const seatedF = seated(TOP);
const varSeatedStart = make(seated({ elev: 12, plane: 10, elbow: 10, rot: 0 }), 'side', 'Seated on the end of a flat bench, start: sitting upright, dumbbells hanging beside the hips.', { extra: BENCH });
const varSeated = make(seatedF, 'side', 'Seated on the end of a flat bench, top: sitting upright, feet flat, arms at shoulder height.', { extra: BENCH });

export default (): Record<string, Pose> => ({
  start,
  end,
  'swinging-wrong': swingWrong,
  'swinging-right': swingRight,
  'shrugging-wrong': shrugWrong,
  'shrugging-right': shrugRight,
  'var-thumbs-up-start': varThumbsStart,
  'var-thumbs-up-end': varThumbs,
  'var-seated-start': varSeatedStart,
  'var-seated-end': varSeated,
});
