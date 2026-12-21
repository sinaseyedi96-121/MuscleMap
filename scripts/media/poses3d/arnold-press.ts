import type { Pose, Prop } from '../../../src/schema/pose';
import { cross3, figure, norm3, sub3, type Figure, type V3 } from '../fk3d';
import { seatedBody, uprightBench } from './barbell-overhead-press';

/*
 * Arnold press, seated against an upright back pad (standing as a variation). Start: dumbbells in front of the
 * shoulders, palms toward the face, elbows in front of the body. Mid: elbows opening out to the sides, palms facing
 * each other. Top: arms straight overhead, palms forward. Wrist targets are relative to each shoulder (x + = outward).
 */
type Turn = 'toward' | 'in' | 'forward';
const OUT = { R: -1, L: 1 } as const;
const PALM: Record<Turn, (o: number) => V3> = { toward: () => [0, 0, -1], in: (o) => [-o, 0, 0], forward: () => [0, 0, 1] };

function press(f: Figure, off: V3, pole: V3): Figure {
  for (const s of ['R', 'L'] as const) {
    const sh = f.j(`shoulder${s}`);
    const o = OUT[s];
    f.armTo(s, [sh[0] + o * off[0], sh[1] + off[1], sh[2] + off[2]], { pole: [o * pole[0], pole[1], pole[2]], hand: [0, 1, 0] });
  }
  return f;
}
const BOTTOM = (f: Figure) => press(f, [-3, 1, 24], [0, -1, 0.4]);
const MID = (f: Figure) => press(f, [13, 21, 15], [1, -0.8, 0.5]);
const TOP = (f: Figure) => press(f, [2, 57.5, 4], [1, -0.2, 0]);

function make(f: Figure, turn: Turn, view: Pose['view'], note: string, bench = true): Pose {
  const handles = (['R', 'L'] as const).map((s) => {
    f.palm(s, PALM[turn](OUT[s]));
    // Handle across the palm: hand × palm keeps one end of the dumbbell the same end through the whole turn.
    const hand = norm3(sub3(f.j(`hand${s}`), f.j(`wrist${s}`)));
    return { type: 'dumbbell', at: { mid: [`wrist${s}`, `hand${s}`] }, axis: cross3(hand, PALM[turn](OUT[s])) } as Prop;
  });
  return f.pose(view, { note, props: [...(bench ? uprightBench() : []), ...handles] });
}
const standing = (head = 4) =>
  figure({ pelvis: [0, 92.8, -1] })
    .head({ flex: head })
    .legTo('R', [-12, 7, 0], { foot: 'flat' })
    .legTo('L', [12, 7, 0], { foot: 'flat' });

const endF = () => TOP(seatedBody({ head: 6 }));

export default (): Record<string, Pose> => ({
  start: make(BOTTOM(seatedBody()), 'toward', 'three-quarter', 'Start: dumbbells in front of the shoulders, palms toward the face, elbows in front of the body.'),
  mid: make(MID(seatedBody()), 'in', 'three-quarter', 'Halfway: elbows opening out to the sides, palms facing each other.'),
  end: make(endF(), 'forward', 'three-quarter', 'Top: arms straight overhead, palms forward.'),
  'arching-back-wrong': make(
    press(seatedBody({ slide: 8, flex: [9.6, -28.3, 12.5], head: 10 }), [12, 34, 7], [1, -0.7, 0.3]),
    'forward',
    'side',
    'Pressing with the hips slid forward and the lower back arched off the backrest.',
  ),
  'arching-back-right': make(press(seatedBody(), [12, 34, 7], [1, -0.7, 0.3]), 'forward', 'side', 'Pressing with the back against the pad, ribs down.'),
  'dumbbells-forward-wrong': make(press(seatedBody({ head: 2 }), [4, 42, 38], [1, -0.5, 0]), 'forward', 'side', 'Top: dumbbells well in front of the head, arms angled forward.'),
  'dumbbells-forward-right': make(endF(), 'forward', 'side', 'Top: dumbbells over the shoulders, arms vertical.'),
  'var-standing-start': make(BOTTOM(standing()), 'toward', 'three-quarter', 'Standing, start: dumbbells in front of the shoulders, palms toward the face.', false),
  'var-standing-mid': make(MID(standing()), 'in', 'three-quarter', 'Standing, halfway: elbows opening out, palms facing each other.', false),
  'var-standing-end': make(TOP(standing(6)), 'forward', 'three-quarter', 'Standing, top: arms straight overhead, palms forward.', false),
});
