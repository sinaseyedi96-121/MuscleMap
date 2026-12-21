import type { Pose, Prop } from '../../../src/schema/pose';
import { figure, norm3, type Figure, type V3 } from '../fk3d';

/*
 * Tibialis raise, leaning on a wall. Hips and upper back rest on the wall (its face is at z = WALL), the heels stand
 * `out` cm in front of the hips, legs straight. The foot pivots on the back edge of its heel, which stays on the floor:
 * the mannequin's ankle sits 7 cm above and 5 cm in front of it.
 */
const DEG = Math.PI / 180;
const WALL = -13;
const FOOT_X = 9;

interface Setup {
  /** Forefoot lift (degrees above flat). */
  lift: number;
  /** Ankles this far in front of the hips (feet flat). */
  out?: number;
  /** Knee bend: the hips slide down the wall. */
  drop?: number;
  pitch?: number;
  spine?: [number, number, number];
  head?: number;
  /** Hips this far off the wall (fault). */
  off?: number;
}

function build(s: Setup): Figure {
  const out = s.out ?? 32;
  const a = s.lift * DEG;
  // Ankle about the heel: (5 forward, 7 up) turned toes-up by `lift`.
  const y = 7 * Math.cos(a) + 5 * Math.sin(a);
  const z = out - 5 + 5 * Math.cos(a) - 7 * Math.sin(a);
  const hz = s.off ?? 0;
  const reach = 86.3;
  const hipY = y + Math.sqrt(reach * reach - (z - hz) ** 2) - (s.drop ?? 0);
  const f = figure({ pelvis: [0, hipY, hz], pitch: s.pitch ?? -1 })
    .spine({ flex: s.spine ?? [0, 0, 0] })
    .head({ flex: s.head ?? 0 })
    .arm('both', { elev: 9, plane: 5, elbow: 8 });
  const flat = Math.asin(4 / 19.5);
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const e = a - flat;
    const foot: V3 = norm3([sgn * 0.09 * Math.cos(e), Math.sin(e), Math.cos(e)]);
    f.legTo(side, [sgn * FOOT_X, y, z], { foot, pole: [sgn * 0.06, 0, 1] });
  }
  if (s.off) {
    // Folded forward: the arms hang straight down from the shoulders.
    for (const side of ['R', 'L'] as const) {
      const sh = f.j(`shoulder${side}`);
      f.armTo(side, [sh[0] * 1.2, sh[1] - 58, sh[2] + 2], { pole: [Math.sign(sh[0]) * 0.3, 0, -1] });
    }
  }
  f.palm('both', 'in');
  return f;
}

// The wall is drawn as an outline, so that the figure still shows from behind.
const W = 44;
const H = 186;
const tube = (from: V3, to: V3): Prop => ({ type: 'frame', from, to, width: 3 });
const wall: Prop[] = [
  tube([-W, 0, WALL - 1.5], [-W, H, WALL - 1.5]),
  tube([W, 0, WALL - 1.5], [W, H, WALL - 1.5]),
  tube([-W, H, WALL - 1.5], [W, H, WALL - 1.5]),
  tube([-W, 1.5, WALL - 1.5], [W, 1.5, WALL - 1.5]),
];
const pose = (s: Setup, note: string): Pose => build(s).pose('side', { note, props: wall });

const START: Setup = { lift: 0 };
const END: Setup = { lift: 30 };
const start = pose(START, 'Start: hips and back on the wall, legs straight, feet flat about a foot length in front of the wall.');
const end = pose(END, 'Top: toes and forefeet pulled up toward the shins, heels on the floor, knees straight.');

const kneesWrong = pose({ lift: 24, drop: 9 }, 'Knees bending and the hips sliding down the wall as the toes come up.');
const kneesRight = pose(END, 'Knees straight, only the ankles move.');
const hipsWrong = pose({ lift: 22, off: 14, pitch: 24, spine: [12, 12, 8], head: 6 }, 'Folding forward at the hips, the back off the wall.');
const hipsRight = pose(END, 'Hips and back stay on the wall.');

const closeStart = pose({ lift: 0, out: 20 }, 'Feet close to the wall, start: feet flat, body nearly upright.');
const closeEnd = pose({ lift: 30, out: 20 }, 'Feet close to the wall, top: toes up.');
const farStart = pose({ lift: 0, out: 48 }, 'Feet far from the wall, start: legs at a clear slant.');
const farEnd = pose({ lift: 30, out: 48 }, 'Feet far from the wall, top: toes up, legs at a clear slant.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'bending-knees-wrong': kneesWrong,
  'bending-knees-right': kneesRight,
  'folding-forward-wrong': hipsWrong,
  'folding-forward-right': hipsRight,
  'var-feet-close-start': closeStart,
  'var-feet-close-end': closeEnd,
  'var-feet-far-start': farStart,
  'var-feet-far-end': farEnd,
});
