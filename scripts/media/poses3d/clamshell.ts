import type { Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure, type V3 } from '../fk3d';

/* Clamshell: lying on the right side, head toward -x, facing +z. The top knee opens about the line hip to ankle. */
interface S { open: number; roll?: number; lift?: number }
function build(s: S): Figure {
  const f = figure({ pelvis: [0, 20, 0], roll: 90 })
    .spine({ twist: [0, s.roll ? s.roll * 0.4 : 0, s.roll ? s.roll * 0.4 : 0] })
    .head({ side: 6 })
    .leg('both', { flex: 45, knee: 90, abd: 0, ankle: 0, toeOut: 0 });
  f.at('hipR', [9, 10.5, 0]);
  const a = f.j('ankleL');
  const t = ((90 - s.open) * Math.PI) / 180;
  const pole: V3 = [0.1, Math.cos(t), Math.sin(t)];
  if (s.open || s.lift) f.legTo('L', [a[0], a[1] + (s.lift ?? 0), a[2]], { pole: [0.35, pole[1], pole[2]], foot: [0.2, 0.1, 1] });
  const r = f.j('shoulderR');
  f.armTo('R', [r[0] - 34, 5, r[2] + 14], { pole: [-0.4, 0, 1], hand: [-0.7, 0, -0.5] });
  const c = f.j('shoulderL');
  f.armTo('L', [c[0] + 6, 6, 34], { pole: [0, 1, 0.4], hand: [-0.3, -0.2, 1] });
  f.palm('L', 'down').palm('R', 'up');
  return f;
}
const band = (f: Figure): Prop[] => {
  const [hr, kr, hl, kl] = (['hipR', 'kneeR', 'hipL', 'kneeL'] as const).map((j) => f.j(j));
  const on = (h: V3, k: V3, dy: number): V3 => [h[0] + (k[0] - h[0]) * 0.8, h[1] + (k[1] - h[1]) * 0.8 + dy, h[2] + (k[2] - h[2]) * 0.8];
  const r = on(hr, kr, 0);
  const l = on(hl, kl, 6);
  return [{ type: 'frame', from: [r[0] - 6, r[1], r[2] + 4], to: [l[0] - 6, l[1], l[2] + 4], width: 3 }, { type: 'frame', from: [r[0] + 6, r[1], r[2] - 4], to: [l[0] + 6, l[1], l[2] - 4], width: 3 }];
};
const pose = (f: Figure, note: string, props?: Prop[]): Pose => f.pose('front', { note, props, camera: { yaw: 12, pitch: 16 } });
const START: S = { open: 0 };
const END: S = { open: 48 };
export default (): Record<string, Pose> => ({
  start: pose(build(START), 'Start: lying on the right side, hips and knees bent, knees and feet together.'),
  end: pose(build(END), 'Top: left knee opened up, feet together, hips stacked.'),
  'rolling-back-wrong': pose(build({ open: 80, roll: 40 }), 'Body rolled back to open the knee further.'),
  'rolling-back-right': pose(build(END), 'Hips stacked, only the knee moves.'),
  'feet-apart-wrong': pose(build({ open: 30, lift: 20 }), 'Whole leg lifting, feet apart.'),
  'feet-apart-right': pose(build(END), 'Feet stay together.'),
  'var-band-start': pose(build(START), 'Band above the knees, start.', band(build(START))),
  'var-band-end': pose(build(END), 'Band above the knees, open.', band(build(END))),
});
