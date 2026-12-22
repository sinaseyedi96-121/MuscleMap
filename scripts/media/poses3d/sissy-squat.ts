import type { Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure } from '../fk3d';
import { SIDES, sgn, tube, footDir, ankleFrom } from '../setups3d';

/* Sissy squat: heels high, knees travel forward, knees to shoulders in one line leaning back. Right hand on a post. */
interface S { shin: number; lean: number; heel: number; hipBend?: number; cave?: boolean; free?: boolean }
const D = Math.PI / 180;
function build(s: S): Figure {
  const a = ankleFrom([-9, 2.5, 14], footDir(s.heel, 'R'));
  const ky = a[1] + 42.6 * Math.cos(s.shin * D);
  const kz = a[2] + 42.6 * Math.sin(s.shin * D);
  const f = figure({ pelvis: [0, ky + 43.5 * Math.cos(s.lean * D), kz - 43.5 * Math.sin(s.lean * D)], pitch: -s.lean + (s.hipBend ?? 0) }).head({ flex: s.lean * 0.35 });
  for (const side of SIDES) {
    const d = footDir(s.heel, side);
    f.legTo(side, ankleFrom([sgn(side) * (s.cave ? 13 : 9), 2.5, 14], d), { foot: d, pole: s.cave ? [-sgn(side) * 0.2, 0, 1] : [sgn(side) * 0.05, 0.1, 1] });
  }
  if (s.free) { for (const side of SIDES) { const h = f.j(`shoulder${side}`); f.armTo(side, [h[0], h[1] - 6, h[2] + 54], { pole: [sgn(side) * 0.4, -1, 0] }); } f.palm('both', 'down'); }
  else {
    const h = f.j('shoulderR');
    f.armTo('R', [-34, h[1] - 24, 24], { pole: [-0.6, -1, -0.3], hand: [0, 0.4, 1] }).palm('R', 'in');
    const p = f.j('hipL');
    f.armTo('L', [p[0] + 9, p[1] + 9, p[2] + 5], { pole: [1, 0, -0.5], hand: [-0.5, -0.5, 0.7] }).palm('L', 'in');
  }
  return f;
}
const POST: Prop[] = [tube([-35, 0, 30], [-35, 160, 30], 5), tube([-50, 1.5, 30], [-20, 1.5, 30], 4)];
const pose = (s: S, note: string, view: Pose['view'] = 'side'): Pose => build(s).pose(view, { note, props: s.free ? [] : POST });
const START: S = { shin: 4, lean: 0, heel: 24 };
const END: S = { shin: 50, lean: 38, heel: 42 };
export default (): Record<string, Pose> => ({
  start: pose(START, 'Start: tall on the balls of the feet, one hand on a post.'),
  end: pose(END, 'Bottom: knees far forward, straight line from knees to shoulders, heels high.'),
  'hips-bending-wrong': pose({ shin: 44, lean: 66, heel: 36, hipBend: 92 }, 'Hips bending and sitting back.'),
  'hips-bending-right': pose(END, 'Hips straight, glutes tight.'),
  'knees-caving-wrong': pose({ ...END, cave: true }, 'Knees falling toward each other.', 'front'),
  'knees-caving-right': pose(END, 'Knees in line with the toes.', 'front'),
  'var-shallow-end': pose({ shin: 30, lean: 22, heel: 32 }, 'Half range: knees less bent.'),
});
