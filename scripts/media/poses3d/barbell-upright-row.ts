import type { Pose } from '../../../src/schema/pose';
import { cross3, figure, norm3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Barbell upright row. Standing tall, feet hip-width (ankles x ±12), overhand grip about shoulder width (wrists x ±24).
 * Start: bar hanging at arm's length in front of the thighs. End: bar pulled close to the body up to the lower chest,
 * elbows out to the sides and about level with the shoulders, forearms angled down to the bar.
 */
interface Stand {
  pitch?: number;
  flex?: [number, number, number];
  pelvis?: V3;
  head?: number;
  elevate?: number;
}
function stander(s: Stand = {}): Figure {
  return figure({ pelvis: s.pelvis ?? [0, 92.8, -1], pitch: s.pitch ?? 1 })
    .spine({ flex: s.flex ?? [0, 0, 0] })
    .head({ flex: s.head ?? -2 })
    .shoulder('both', { elevate: s.elevate ?? 0 })
    .legTo('R', [-12, 7, 0], { foot: 'flat' })
    .legTo('L', [12, 7, 0], { foot: 'flat' });
}
/** Wrists at (∓x, y, z) (relative to the chest point under the neck when `rel`), elbows toward `pole` (x + = outward). */
function pull(f: Figure, w: V3, pole: V3, hand: V3 = [0, -1, 0.15]): Figure {
  const x = Math.abs(w[0]);
  f.armTo('R', [-x, w[1], w[2]], { pole: [-pole[0], pole[1], pole[2]], hand });
  f.armTo('L', [x, w[1], w[2]], { pole, hand });
  return f;
}
/** Wrist point relative to the neck: (x, dy below the neck, dz in front of it). */
const rel = (f: Figure, x: number, dy: number, dz: number): V3 => {
  const n = f.j('neck');
  return [x, n[1] - dy, n[2] + dz];
};

const make = (f: Figure, view: Pose['view'], note: string): Pose => {
  // Overhand grip on a bar along x: palm = bar axis × hand (toward the body while the hands point down).
  for (const s of ['R', 'L'] as const) f.palm(s, norm3(cross3([1, 0, 0], norm3(sub3(f.j(`hand${s}`), f.j(`wrist${s}`))))));
  return f.pose(view, { note, props: [{ type: 'barbell', at: { mid: ['wristR', 'handR', 'wristL', 'handL'] }, plates: 'medium' }] });
};

const GRIP = 24;
const startF = (() => {
  const f = stander();
  return pull(f, rel(f, GRIP, 59, 12), [0.4, 0, -1], [0, -1, 0.1]);
})();
const top = (x: number, dy: number, pole: V3, s: Stand = {}, dz = 13) => {
  const f = stander(s);
  return pull(f, rel(f, x, dy, dz), pole);
};
const endF = top(GRIP, 22, [1, 0.55, -0.2]);
const start = make(startF, 'front', 'Start: standing tall, bar hanging at arm\'s length in front of the thighs, overhand grip about shoulder width.');
const end = make(endF, 'front', 'Top: bar at the lower chest, close to the body, elbows out to the sides about level with the shoulders.');

// Pulling too high with a narrow grip: bar at the chin, elbows well above the shoulders.
const highF = top(8, 4, [1, 1, -0.2], { elevate: 10 }, 20);
const highWrong = make(highF, 'front', 'Top: hands almost touching, bar pulled up to the chin, elbows well above shoulder height.');
const highRight = make(endF, 'front', 'Top: grip about shoulder width, bar at the lower chest, elbows level with the shoulders.');

// Leaning back to swing the bar up.
const leanF = top(GRIP, 22, [1, 0.55, -0.2], { pelvis: [0, 91.8, 5], pitch: -9, flex: [-12, -5, 0], head: 4 });
const leanWrong = make(leanF, 'side', 'Top: torso leaning back about 15°, hips pushed forward, lower back arched.');
const leanRight = make(endF, 'side', 'Top: torso upright, bar at the lower chest.');

// Grip width (end).
const hang = (x: number) => {
  const f = stander();
  return pull(f, rel(f, x, 59, 12), [0.4, 0, -1], [0, -1, 0.1]);
};
const varNarrowStart = make(hang(12), 'front', 'Narrow grip, start: hands about half shoulder width, bar hanging in front of the thighs.');
const varWideStart = make(hang(40), 'front', 'Wide grip, start: hands about twice shoulder width, bar hanging in front of the thighs.');
const varNarrow = make(top(12, 22, [1, 0.35, -0.3]), 'front', 'Narrow grip, top: hands about half shoulder width, elbows bent more, bar at the lower chest.');
const varWide = make(top(40, 30, [1, 0.25, -0.1]), 'front', 'Wide grip, top: hands about twice shoulder width, elbows bent less, bar a little lower, upper arms at shoulder height.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'pulling-too-high-wrong': highWrong,
  'pulling-too-high-right': highRight,
  'leaning-back-wrong': leanWrong,
  'leaning-back-right': leanRight,
  'var-narrow-grip-start': varNarrowStart,
  'var-narrow-grip-end': varNarrow,
  'var-wide-grip-start': varWideStart,
  'var-wide-grip-end': varWide,
});
