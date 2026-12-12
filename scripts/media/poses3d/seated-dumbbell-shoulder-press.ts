import type { Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure, type V3 } from '../fk3d';
import { seatedBody, uprightBench } from './barbell-overhead-press';
import { palmOnHandle } from './dumbbell-bench-press';

/*
 * Dumbbell shoulder press (seated against an upright back pad; standing as a variation). Start: dumbbells beside the
 * shoulders at about shoulder height, palms forward, elbows under the hands and slightly in front of the body (~30°).
 * Top: arms straight overhead, dumbbells a little closer together. Wrist targets are relative to each shoulder.
 */
const mx = (v: V3): V3 => [-v[0], v[1], v[2]];

/** Wrists at shoulder + offset (right side given as x + = outward; mirrored), elbows toward `pole` (x + = outward). */
function press(f: Figure, off: V3, pole: V3, hand: V3 = [0, 1, 0]): Figure {
  for (const s of ['R', 'L'] as const) {
    const sh = f.j(`shoulder${s}`);
    const m = (v: V3) => (s === 'R' ? mx(v) : v);
    const o = m(off);
    f.armTo(s, [sh[0] + o[0], sh[1] + o[1], sh[2] + o[2]], { pole: m(pole), hand: m(hand) });
  }
  return f;
}
const BOTTOM: V3 = [12, 6, 12];
const BOTTOM_POLE: V3 = [0.6, -1, 0.7];
const TOP: V3 = [2, 57.5, 4];
const TOP_POLE: V3 = [1, -0.2, 0];
const MID: V3 = [12, 34, 7];
const MID_POLE: V3 = [1, -0.7, 0.3];

function dumbbells(axis: V3 = [1, 0, 0]): Prop[] {
  return (['R', 'L'] as const).map((s) => ({ type: 'dumbbell', at: { mid: [`wrist${s}`, `hand${s}`] }, axis }) as Prop);
}
const make = (f: Figure, view: Pose['view'], note: string, x: { axis?: V3; bench?: boolean } = {}): Pose => {
  // Palms across the handles: forward (handles across) or toward each other (handles front to back).
  for (const s of ['R', 'L'] as const) palmOnHandle(f, s, x.axis ?? [1, 0, 0]);
  return f.pose(view, { note, props: [...(x.bench === false ? [] : uprightBench()), ...dumbbells(x.axis)] });
};

const startF = press(seatedBody(), BOTTOM, BOTTOM_POLE);
const endF = press(seatedBody({ head: 6 }), TOP, TOP_POLE);
const start = make(startF, 'front', 'Start: back against the pad, dumbbells beside the shoulders, palms forward, elbows under the hands and slightly in front of the body.');
const end = make(endF, 'front', 'Top: arms straight overhead, dumbbells a little closer together, back still on the pad.');

// Arching off the backrest mid-press: hips slid forward, lower back arched away from the pad, upper back still on it.
const archWrong = make(
  press(seatedBody({ slide: 8, flex: [9.6, -28.3, 12.5], head: 10 }), MID, MID_POLE),
  'side',
  'Pressing with the hips slid forward and the lower back arched off the backrest, chest pushed up; the upper back stays on the pad.',
);
const archRight = make(press(seatedBody(), MID, MID_POLE), 'side', 'Pressing with the back against the pad, ribs down, feet planted.');

// Elbows behind the body at the bottom.
const behindWrong = make(press(seatedBody(), [15, 5, -9], [0.4, -1, -1.3]), 'side', 'Bottom: elbows pulled back behind the line of the torso.');
const behindRight = make(startF, 'side', 'Bottom: elbows slightly in front of the body (about 30°).');

// ---- variations
const varPalms = make(press(seatedBody(), [5, 6, 16], [0.25, -1, 1]), 'three-quarter', 'Palms facing each other, start: handles front to back, elbows in front of the body.', { axis: [0, 0, 1] });

const varPalmsEnd = make(press(seatedBody({ head: 6 }), TOP, [0.6, -0.4, 0.6]), 'three-quarter', 'Palms facing each other, top: arms straight overhead, handles front to back.', { axis: [0, 0, 1] });

const standF = () => figure({ pelvis: [0, 92.8, -1], pitch: 0 })
  .head({ flex: 6 })
  .legTo('R', [-12, 7, 0], { foot: 'flat' })
  .legTo('L', [12, 7, 0], { foot: 'flat' });
const varStandingStart = make(press(standF(), BOTTOM, BOTTOM_POLE), 'side', 'Standing, start: feet hip-width, dumbbells beside the shoulders, palms forward.', { bench: false });
const varStanding = make(press(standF(), TOP, TOP_POLE), 'side', 'Standing, top: feet hip-width, dumbbells pressed overhead, torso upright.', { bench: false });

export default (): Record<string, Pose> => ({
  start,
  end,
  'arching-back-wrong': archWrong,
  'arching-back-right': archRight,
  'elbows-behind-wrong': behindWrong,
  'elbows-behind-right': behindRight,
  'var-palms-facing-start': varPalms,
  'var-palms-facing-end': varPalmsEnd,
  'var-standing-start': varStandingStart,
  'var-standing-end': varStanding,
});
