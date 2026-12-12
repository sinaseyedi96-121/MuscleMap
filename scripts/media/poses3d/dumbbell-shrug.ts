import type { Pose, Prop } from '../../../src/schema/pose';
import { type Figure, type V3 } from '../fk3d';
import { hangTo, shrugFigure } from './barbell-shrug';

/*
 * Dumbbell shrug. Standing tall, feet hip-width, arms straight at the sides, a dumbbell in each hand, palms facing in
 * (handles front to back, beside the thighs). Start: shoulders relaxed and low. End: shoulders lifted straight up
 * toward the ears (about 9 cm), arms still straight, head neutral.
 */
const SIDE_X = 27;
const dbs = (axis: V3 = [0, 0, 1]): Prop[] => (['R', 'L'] as const).map((s) => ({ type: 'dumbbell', at: { mid: [`wrist${s}`, `hand${s}`] }, axis }) as Prop);
const BENCH: Prop[] = [
  { type: 'pad', from: [0, 40, -42], to: [0, 40, 16], thickness: 8, width: 28 },
  { type: 'frame', from: [0, 36, -30], to: [0, 0, -30], width: 3 },
  { type: 'frame', from: [0, 36, 4], to: [0, 0, 4], width: 3 },
];
/** Handles front to back: palms facing in, toward the body. */
const pose = (f: Figure, view: Pose['view'], note: string, extra: Prop[] = []): Pose => f.palm('both', 'in').pose(view, { note, props: [...extra, ...dbs()] });
const SIDES = (f: Figure, x = SIDE_X) => hangTo(f, x, 0, { pole: [-0.2, 0, -1], hand: [0, -1, 0] });

const startF = SIDES(shrugFigure({ elevate: -4 }));
const endF = SIDES(shrugFigure({ elevate: 25 }));

const start = pose(startF, 'front', 'Start: standing tall, arms straight at the sides, palms facing in, shoulders relaxed and low.');
const end = pose(endF, 'front', 'Top: shoulders lifted straight up toward the ears, arms still straight, head neutral.');

const rollWrong = pose(SIDES(shrugFigure({ elevate: 18, protract: 20, spine: [0, 6, 12], head: 6 })), 'side', 'Top: shoulders rolled forward and up, upper back rounded.');
const rollRight = pose(endF, 'side', 'Top: shoulders lifted straight up, upper back neutral.');

const headWrong = pose(SIDES(shrugFigure({ elevate: 25, spine: [0, 0, 14], head: 22 })), 'side', 'Top: head pushed forward, chin ahead of the chest.');
const headRight = pose(SIDES(shrugFigure({ elevate: 25, head: 4 })), 'side', 'Top: head stacked over the shoulders, chin slightly tucked.');

// Arms held about 30° out from the sides, shoulders lifted.
const OUT = (f: Figure) => f.arm('both', { elev: 30, plane: 0, elbow: 3, hand: [0, -1, 0] });
const varOutStart = pose(OUT(shrugFigure({ elevate: -4 })), 'front', 'Arms out, start: straight arms held about 30° out from the sides, shoulders low.');
const varOutEnd = pose(OUT(shrugFigure({ elevate: 25 })), 'front', 'Arms out, top: straight arms held about 30° out from the sides, shoulders lifted.');
// Seated on the end of a flat bench, dumbbells hanging beside it.
const varSeatedStart = pose(SIDES(shrugFigure({ elevate: -4, seated: true }), 28), 'front', 'Seated, start: sitting upright on the end of a flat bench, feet flat, dumbbells beside the bench, shoulders low.', BENCH);
const varSeatedEnd = pose(SIDES(shrugFigure({ elevate: 25, seated: true }), 28), 'front', 'Seated, top: shoulders lifted, arms still straight.', BENCH);

export default (): Record<string, Pose> => ({
  start,
  end,
  'rolling-shoulders-wrong': rollWrong,
  'rolling-shoulders-right': rollRight,
  'head-forward-wrong': headWrong,
  'head-forward-right': headRight,
  'var-arms-out-start': varOutStart,
  'var-arms-out-end': varOutEnd,
  'var-seated-start': varSeatedStart,
  'var-seated-end': varSeatedEnd,
});
