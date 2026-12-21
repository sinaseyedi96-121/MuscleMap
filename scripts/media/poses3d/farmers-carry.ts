import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure, type V3 } from '../fk3d';
import { hangTo } from './barbell-shrug';

/*
 * Farmer's carry: walking tall with a heavy dumbbell in each hand, arms straight at the sides, palms facing the
 * thighs. The figure walks on the spot: start = right foot in front, mid = left leg passing with its foot off the
 * floor, end = left foot in front. The suitcase carry is the same walk with one dumbbell, in the right hand.
 */
type Phase = 'right-front' | 'passing' | 'left-front';
interface Opt {
  phase: Phase;
  spine?: [number, number, number];
  side?: [number, number, number];
  head?: number;
  headSide?: number;
  protract?: number;
  elevate?: number;
  roll?: number;
  /** One dumbbell (right hand); the free arm hangs a little out from the side. */
  oneHand?: boolean;
}
const FRONT_Z = 26;
const BACK_Z = -31;

function walker(o: Opt): Figure {
  const f = figure({ pelvis: [0, o.phase === 'passing' ? 92.6 : 89.6, 0], pitch: 2, roll: o.roll ?? 0 })
    .spine({ flex: o.spine ?? [0, 0, 0], side: o.side ?? [0, 0, 0] })
    .head({ flex: o.head ?? 0, side: o.headSide ?? 0 })
    .shoulder('both', { protract: o.protract ?? -3, elevate: o.elevate ?? -2 });
  const front = (s: 'R' | 'L', x: number) => f.legTo(s, [x, 7, FRONT_Z], { foot: 'flat', toeOut: 5, pole: [x * 0.01, 0, 1] });
  // Back foot: heel lifted, toes still on the floor.
  const back = (s: 'R' | 'L', x: number) => f.legTo(s, [x, 14, BACK_Z], { foot: [x * 0.01, -0.62, 0.8], pole: [x * 0.01, 0, 1] });
  if (o.phase === 'right-front') {
    front('R', -9);
    back('L', 9);
  } else if (o.phase === 'left-front') {
    front('L', 9);
    back('R', -9);
  } else {
    f.legTo('R', [-9, 7, 0], { foot: 'flat', toeOut: 5 });
    f.legTo('L', [9, 17, -8], { foot: [0.05, -0.3, 0.95], pole: [0.05, 0, 1] });
  }
  hangTo(f, 28, f.j('shoulderR')[2], { pole: [-0.2, 0, -1], hand: [0, -1, 0] });
  // Free arm: hanging, a little out from the side.
  if (o.oneHand) {
    const sh = f.j('shoulderL');
    f.armTo('L', [sh[0] + 13, sh[1] - 56.5, sh[2] + 3], { pole: [0.4, 0, -1] });
  }
  return f.palm('both', 'in');
}

const db = (s: 'R' | 'L'): Prop => ({ type: 'dumbbell', at: { mid: [`wrist${s}`, `hand${s}`] }, axis: [0, 0, 1] });
const both = (f: Figure, view: Pose['view'], note: string): Pose => f.pose(view, { note, props: [db('R'), db('L')] });
const one = (f: Figure, view: Pose['view'], note: string, marks?: Mark[]): Pose => f.pose(view, { note, props: [db('R')], marks });

const start = both(walker({ phase: 'right-front' }), 'three-quarter', 'Short step, right foot in front: standing tall, a dumbbell at each side.');
const mid = both(walker({ phase: 'passing' }), 'three-quarter', 'Left leg passing, trunk upright and still, dumbbells hanging at the sides.');
const end = both(walker({ phase: 'left-front' }), 'three-quarter', 'Short step, left foot in front: standing tall, a dumbbell at each side.');

// Leaning: suitcase carry with the trunk bent toward the load, front view. The line shows the vertical.
const plumb = (f: Figure): Mark[] => {
  const p: V3 = f.j('pelvis');
  return [{ type: 'line', from: p, to: [p[0], 178, p[2]], dashed: true }];
};
const leanF = walker({ phase: 'right-front', oneHand: true, side: [-9, -12, -8], headSide: 10 });
const tallF = walker({ phase: 'right-front', oneHand: true });
const leanWrong = one(leanF, 'front', 'One dumbbell: trunk bent toward the loaded side, loaded shoulder pulled down.', plumb(leanF));
const leanRight = one(tallF, 'front', 'One dumbbell: trunk vertical, shoulders level.', plumb(tallF));

const slumpWrong = both(walker({ phase: 'right-front', spine: [2, 11, 16], head: 6, protract: 20, elevate: -4 }), 'side', 'Upper back rounded, shoulders pulled forward by the dumbbells, head ahead of the chest.');
const slumpRight = both(walker({ phase: 'right-front' }), 'side', 'Chest up, shoulders back over the hips, eyes ahead.');

const suit = (phase: Phase, note: string): Pose => one(walker({ phase, oneHand: true }), 'front', note);

export default (): Record<string, Pose> => ({
  start,
  mid,
  end,
  'leaning-to-the-side-wrong': leanWrong,
  'leaning-to-the-side-right': leanRight,
  'shoulders-slumping-wrong': slumpWrong,
  'shoulders-slumping-right': slumpRight,
  'var-one-hand-start': suit('right-front', 'Suitcase carry, right foot in front: one dumbbell in the right hand, trunk vertical.'),
  'var-one-hand-mid': suit('passing', 'Suitcase carry, left leg passing, trunk still vertical.'),
  'var-one-hand-end': suit('left-front', 'Suitcase carry, left foot in front, trunk still vertical.'),
});
