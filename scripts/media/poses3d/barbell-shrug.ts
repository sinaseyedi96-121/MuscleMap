import type { Pose, Prop } from '../../../src/schema/pose';
import { dist3, figure, type Figure, type V3 } from '../fk3d';

/*
 * Barbell shrug. Standing tall, feet hip-width, bar hanging at arm's length in front of the thighs, overhand grip
 * about shoulder-width (wrists 23 cm from the middle). Start: shoulders relaxed and low. End: shoulders lifted straight
 * up toward the ears (about 9 cm), arms still straight, head neutral.
 * shrugFigure() and hangTo() are shared with dumbbell-shrug.
 */
export interface Shrug {
  /** Shoulder shrug angle (+ up); 25 lifts the shoulders about 8 cm above neutral. */
  elevate: number;
  protract?: number;
  spine?: [number, number, number];
  head?: number;
  seated?: boolean;
}
export function shrugFigure(s: Shrug): Figure {
  const f = figure({ pelvis: s.seated ? [0, 53, -6] : [0, 92.8, -1], pitch: s.seated ? 2 : 1 })
    .spine({ flex: s.spine ?? [0, 0, 0] })
    .head({ flex: s.head ?? 0 })
    .shoulder('both', { elevate: s.elevate, protract: s.protract ?? 0 });
  if (s.seated) {
    f.legTo('R', [-15, 7, 38], { foot: 'flat', toeOut: 12 });
    f.legTo('L', [15, 7, 38], { foot: 'flat', toeOut: 12 });
  } else {
    f.legTo('R', [-11, 7, 0], { foot: 'flat' });
    f.legTo('L', [11, 7, 0], { foot: 'flat' });
  }
  return f;
}
/** Straight arms hanging from the shoulders to a wrist at x (mirrored) and fore-aft z: the wrist height is solved. */
export function hangTo(f: Figure, x: number, z: number, o: { reach?: number; pole?: V3; hand?: V3 } = {}): Figure {
  const reach = o.reach ?? 58.6;
  for (const s of ['R', 'L'] as const) {
    const sgn = s === 'R' ? -1 : 1;
    const sh = f.j(`shoulder${s}`);
    const flat = dist3([sgn * x, sh[1], z], sh);
    const pole = o.pole ?? [-0.3, 0, -1];
    f.armTo(s, [sgn * x, sh[1] - Math.sqrt(reach * reach - flat * flat), z], { pole: [-sgn * pole[0], pole[1], pole[2]], hand: o.hand });
  }
  return f;
}

const BAR: Prop = { type: 'barbell', at: { mid: ['wristR', 'handR', 'wristL', 'handL'] }, plates: 'large' };
/** Overhand grip, arms hanging: palms facing back (toward the thighs in front, away from them behind the back). */
const pose = (f: Figure, view: Pose['view'], note: string, camera?: Pose['camera']): Pose =>
  f.palm('both', 'back').pose(view, { note, props: [BAR], ...(camera ? { camera } : {}) });
const FRONT = (f: Figure, x = 23) => hangTo(f, x, 12);

const startF = FRONT(shrugFigure({ elevate: -4 }));
const endF = FRONT(shrugFigure({ elevate: 25 }));

const start = pose(startF, 'front', 'Start: standing tall, arms straight, bar in front of the thighs, shoulders relaxed and low.');
const end = pose(endF, 'front', 'Top: shoulders lifted straight up toward the ears, arms still straight, head neutral.');

const rollWrong = pose(FRONT(shrugFigure({ elevate: 18, protract: 20, spine: [0, 6, 12], head: 6 })), 'side', 'Top: shoulders rolled forward and up, upper back rounded.');
const rollRight = pose(endF, 'side', 'Top: shoulders lifted straight up, upper back neutral.');

const headWrong = pose(FRONT(shrugFigure({ elevate: 25, spine: [0, 0, 14], head: 22 })), 'side', 'Top: head pushed forward, chin jutting ahead of the chest.');
const headRight = pose(FRONT(shrugFigure({ elevate: 25, head: 4 })), 'side', 'Top: head stacked over the shoulders, chin slightly tucked.');

const WIDE = (f: Figure) => hangTo(f, 44, 10, { pole: [-1, 0, -0.4] });
const varWideStart = pose(WIDE(shrugFigure({ elevate: -4 })), 'front', 'Wide grip, start: hands about 1.5-2 times shoulder width, arms angled out from the sides.');
const varWideEnd = pose(WIDE(shrugFigure({ elevate: 25 })), 'front', 'Wide grip, top: shoulders lifted, arms still angled out.');
// Bar behind the thighs, palms facing back; seen from behind and to the right so the hands are not hidden.
const BEHIND = (f: Figure) => hangTo(f, 23, -14, { pole: [-0.4, 0, -1] });
const BEHIND_CAM = { yaw: 145, pitch: 15 };
const varBehindStart = pose(BEHIND(shrugFigure({ elevate: -4, protract: -6 })), 'back', 'Bar behind the back, start: bar held behind the thighs, palms facing back, shoulders low.', BEHIND_CAM);
const varBehindEnd = pose(BEHIND(shrugFigure({ elevate: 25, protract: -6 })), 'back', 'Bar behind the back, top: shoulders lifted, arms still straight.', BEHIND_CAM);

export default (): Record<string, Pose> => ({
  start,
  end,
  'rolling-shoulders-wrong': rollWrong,
  'rolling-shoulders-right': rollRight,
  'head-forward-wrong': headWrong,
  'head-forward-right': headRight,
  'var-wide-grip-start': varWideStart,
  'var-wide-grip-end': varWideEnd,
  'var-bar-behind-start': varBehindStart,
  'var-bar-behind-end': varBehindEnd,
});
