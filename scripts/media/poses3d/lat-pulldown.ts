import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { dist3, figure, madd3, type Figure, type V3 } from '../fk3d';

/*
 * Lat pulldown, seated on the machine's seat (pad top y = 44), thighs under the roller pad, feet flat on the floor.
 * The pulley is on the top beam above and slightly in front of the lifter (y = 208, z = 6); the weight stack stands
 * behind the seat. Wide overhand grip (wrists 40 cm from the middle).
 * Start: arms straight overhead, slight lean back. End: bar at the upper chest, torso leaning back ~15°, chest up,
 * elbows down and a little back, shoulders pulled down.
 */
const PELVIS: V3 = [0, 53, 0];
const PULLEY: V3 = [0, 206, 8];

type Grip = 'wide' | 'close-neutral' | 'underhand';
const GRIP_X: Record<Grip, number> = { wide: 40, 'close-neutral': 5.5, underhand: 21 };
const POLE: Record<Grip, V3> = { wide: [-1, -0.9, -0.25], 'close-neutral': [-0.45, -1, 0.25], underhand: [-0.45, -1, -0.05] };

interface Seat {
  /** Whole-body tilt (negative = leaning back). */
  pitch?: number;
  spine?: [number, number, number];
  head?: number;
  elevate?: number;
  protract?: number;
}
function seated(s: Seat): Figure {
  const f = figure({ pelvis: PELVIS, pitch: s.pitch ?? 0 })
    .spine({ flex: s.spine ?? [0, 0, 0] })
    .head({ flex: s.head ?? 0 })
    .shoulder('both', { elevate: s.elevate ?? 0, protract: s.protract ?? 0 });
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    f.legTo(side, [sgn * 15, 7, 45], { foot: 'flat', toeOut: 10, pole: [sgn * 0.15, 1, 0.6] });
  }
  return f;
}

/** Arms straight overhead: wrists `reach` cm from the shoulders, `fwd` cm in front of them. */
function overhead(f: Figure, grip: Grip, reach = 57.8, fwd = 8): Figure {
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const sh = f.j(`shoulder${side}`);
    const x = sgn * GRIP_X[grip];
    const z = sh[2] + fwd;
    const flat = dist3([x, sh[1], z], sh);
    const y = sh[1] + Math.sqrt(reach * reach - flat * flat);
    f.armTo(side, [x, y, z], { pole: [sgn * 1, -0.3, -0.3], hand: [0, 1, 0.12] });
  }
  return f;
}

/** Wrists on a point of the upper trunk: `down` cm below the neck along the trunk, `out` cm in front of it. */
function toChest(f: Figure, grip: Grip, down: number, out: number, hand: V3 = [0, 1, 0.12]): Figure {
  const c = f.frame('chest');
  const p = madd3(madd3(c.o, c.y, -down), c.z, out);
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const pole = POLE[grip];
    f.armTo(side, [sgn * GRIP_X[grip], p[1], p[2]], { pole: [-sgn * pole[0], pole[1], pole[2]], hand });
  }
  return f;
}

/** Column of the machine, far enough behind the seat that a lifter leaning far back stays in front of it. */
const COL_Z = -78;
const MACHINE: Prop[] = [
  // Seat and its post, the thigh roller on its arm, the column, top beam and weight stack behind.
  { type: 'pad', from: [0, 40, -20], to: [0, 40, 22], thickness: 8, width: 40 },
  { type: 'frame', from: [0, 36, 0], to: [0, 0, 0], width: 5 },
  { type: 'frame', from: [0, 0, COL_Z], to: [0, 0, 30], width: 5 },
  { type: 'roller', at: [0, 66, 33], r: 6, length: 58 },
  { type: 'frame', from: [0, 66, 33], to: [0, 36, 12], width: 4 },
  { type: 'frame', from: [0, 0, COL_Z], to: [0, 214, COL_Z], width: 6 },
  { type: 'frame', from: [0, 214, COL_Z], to: [0, 214, 10], width: 6 },
  { type: 'stack', at: [0, 0, COL_Z - 16], h: 90 },
];
function handleProps(grip: Grip): Prop[] {
  const at = { mid: ['wristR', 'handR', 'wristL', 'handL'] } as const;
  if (grip === 'close-neutral') {
    // V-handle: two short parallel grips (front to back) joined at the top, hanging from the cable.
    return [
      { type: 'cable', from: { mid: ['handR', 'handL'], dy: 6 }, to: PULLEY, handle: 'none' },
      { type: 'bar', at: { mid: ['wristR', 'handR'] }, axis: [0, 0, 1], length: 13 },
      { type: 'bar', at: { mid: ['wristL', 'handL'] }, axis: [0, 0, 1], length: 13 },
      { type: 'frame', from: { mid: ['wristR', 'handR'], dz: 6 }, to: { mid: ['handR', 'handL'], dy: 6 }, width: 2.5 },
      { type: 'frame', from: { mid: ['wristL', 'handL'], dz: 6 }, to: { mid: ['handR', 'handL'], dy: 6 }, width: 2.5 },
    ];
  }
  return [
    { type: 'cable', from: { mid: ['wristR', 'handR', 'wristL', 'handL'] }, to: PULLEY, handle: 'none' },
    { type: 'bar', at, length: grip === 'wide' ? 120 : 110 },
  ];
}
/** Hands point up along the cable: overhand palms face forward, underhand toward the lifter, V-handle each other. */
const PALM: Record<Grip, 'forward' | 'back' | 'in'> = { wide: 'forward', underhand: 'back', 'close-neutral': 'in' };
const pose = (f: Figure, view: Pose['view'], note: string, grip: Grip = 'wide', marks?: Mark[], camera?: Pose['camera']): Pose =>
  f.palm('both', PALM[grip]).pose(view, { note, props: [...MACHINE, ...handleProps(grip)], marks, ...(camera ? { camera } : {}) });

const START: Seat = { pitch: -6, spine: [-2, -1, 0], head: 0, elevate: 6 };
const END: Seat = { pitch: -15, spine: [-3, -6, -2], head: 4, elevate: -8, protract: -12 };
const startF = overhead(seated(START), 'wide');
const endF = toChest(seated(END), 'wide', 7, 13);

const start = pose(startF, 'front', 'Start: arms straight overhead holding the bar wide, thighs under the pad, slight lean back.');
const end = pose(endF, 'front', 'End: bar at the upper chest, torso leaning back about 15°, elbows down and a little back, shoulders down.');

// Behind the neck: torso upright, head and upper back pushed forward, bar behind the head at the base of the neck.
const behindF = seated({ pitch: 2, spine: [0, 6, 14], head: 22, elevate: 0, protract: -14 });
{
  const n = behindF.j('neck');
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    behindF.armTo(side, [sgn * 42, n[1] + 1, n[2] - 9], { pole: [sgn * 1, -0.6, -0.8], hand: [0, 1, -0.1] });
  }
}
const behindWrong = pose(behindF, 'side', 'Bar pulled down behind the head, head pushed forward, elbows pulled back behind the body.');
const behindRight = pose(endF, 'side', 'Bar pulled in front of the face to the upper chest, torso leaning back slightly, head in line.');

// Leaning far back: torso about 45° back, lower back arched, bar at the stomach.
const leanF = toChest(seated({ pitch: -32, spine: [-12, -8, -2], head: 10, elevate: -6, protract: -12 }), 'wide', 32, 18);
const leanWrong = pose(leanF, 'side', 'Torso leaning back about 45°, lower back arched, bar pulled to the stomach.');
const leanRight = pose(endF, 'side', 'Small lean back (about 10-20°), torso still, bar at the upper chest.');

// ---- grip variations: full reps (arms overhead -> bar at the chest), front view like the main animation.
// The V-handle is pulled lower than the bar (wrists 23 cm down the trunk from the neck): handle at the upper-to-mid
// chest, elbows down and in front of the ribs.
const varCloseStart = pose(
  overhead(seated(START), 'close-neutral', 57.8, 10),
  'three-quarter',
  'Close neutral grip (V-handle), start: arms straight overhead, hands together, palms facing each other.',
  'close-neutral',
);
const varCloseEnd = pose(
  toChest(seated({ ...END, pitch: -16 }), 'close-neutral', 23, 17, [0, 1, 0.05]),
  'three-quarter',
  'Close neutral grip (V-handle), end: handle at the lower chest, palms facing each other, elbows in front of the ribs.',
  'close-neutral',
);
const varUnderStart = pose(overhead(seated(START), 'underhand'), 'front', 'Underhand grip, start: arms straight overhead, palms facing you, hands about shoulder-width.', 'underhand');
const varUnderEnd = pose(
  toChest(seated(END), 'underhand', 10, 13, [0, 1, -0.15]),
  'front',
  'Underhand grip, end: bar at the upper chest, palms facing you, elbows close to the sides.',
  'underhand',
);

export default (): Record<string, Pose> => ({
  start,
  end,
  'behind-the-neck-wrong': behindWrong,
  'behind-the-neck-right': behindRight,
  'leaning-far-back-wrong': leanWrong,
  'leaning-far-back-right': leanRight,
  'var-close-neutral-start': varCloseStart,
  'var-close-neutral-end': varCloseEnd,
  'var-underhand-start': varUnderStart,
  'var-underhand-end': varUnderEnd,
});
