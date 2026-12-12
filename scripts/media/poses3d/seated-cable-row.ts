import type { Pose, Prop } from '../../../src/schema/pose';
import { dist3, figure, madd3, type Figure, type V3 } from '../fk3d';

/*
 * Seated cable row on a long low bench (pad top y = 42) with a slanted footplate in front and the low pulley and
 * weight stack in front of the feet (pulley at y = 44, z = 96). Knees slightly bent, feet on the footplate.
 * Close V-handle, palms facing each other (grips upright), wrists 5.5 cm from the middle.
 * Start: arms straight, shoulder blades let forward, torso leaning forward slightly from the hips, back flat.
 * End: handle at the lower ribs, elbows back close to the body, shoulder blades squeezed, torso about upright.
 */
const PELVIS: V3 = [0, 51, 0];
const PULLEY: V3 = [0, 44, 96];

type Grip = 'v' | 'wide' | 'underhand' | 'wide-neutral';
const GRIP_X: Record<Grip, number> = { v: 5.5, wide: 33, underhand: 19, 'wide-neutral': 25 };
/** Hands point forward along the cable: V-handle and wide neutral palms face each other, overhand down, underhand up. */
const PALM: Record<Grip, 'in' | 'down' | 'up'> = { v: 'in', wide: 'down', underhand: 'up', 'wide-neutral': 'in' };

interface Seat {
  pitch?: number;
  spine?: [number, number, number];
  head?: number;
  protract?: number;
}
function seated(s: Seat): Figure {
  const f = figure({ pelvis: PELVIS, pitch: s.pitch ?? 0 })
    .spine({ flex: s.spine ?? [0, 0, 0] })
    .head({ flex: s.head ?? 0 })
    .shoulder('both', { protract: s.protract ?? 0 });
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    // Soles on the slanted footplate: toes up and forward.
    f.legTo(side, [sgn * 14, 27, 78], { foot: [sgn * 0.1, 0.8, 0.6], pole: [sgn * 0.15, 1, 0.2] });
  }
  return f;
}

/** Arms reaching forward toward the pulley: wrists `reach` cm from the shoulders, `drop` cm below them. */
function reachArms(f: Figure, grip: Grip, reach = 58.4, drop = 10): Figure {
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const sh = f.j(`shoulder${side}`);
    const x = sgn * GRIP_X[grip];
    const flat = dist3([x, sh[1] - drop, sh[2]], sh);
    f.armTo(side, [x, sh[1] - drop, sh[2] + Math.sqrt(reach * reach - flat * flat)], { pole: [sgn * 0.5, -1, 0] });
  }
  return f;
}
/** Handle pulled to the trunk: `down` cm from the neck along the trunk, `out` cm in front of it. */
function pullArms(f: Figure, grip: Grip, down: number, out: number, pole: V3 = [-0.3, -0.6, -1], hand?: V3): Figure {
  const c = f.frame('chest');
  const p = madd3(madd3(c.o, c.y, -down), c.z, out);
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    f.armTo(side, [sgn * GRIP_X[grip], p[1], p[2]], { pole: [-sgn * pole[0], pole[1], pole[2]], hand });
  }
  return f;
}

const MACHINE: Prop[] = [
  { type: 'pad', from: [0, 38, -45], to: [0, 38, 28], thickness: 8, width: 30 },
  { type: 'frame', from: [0, 2, -45], to: [0, 2, 110], width: 5 },
  { type: 'frame', from: [0, 34, -32], to: [0, 2, -32], width: 4 },
  { type: 'frame', from: [0, 34, 16], to: [0, 2, 16], width: 4 },
  // Footplate, slanted back toward the lifter.
  { type: 'pad', from: [0, 12, 90], to: [0, 50, 80], thickness: 4, width: 50 },
  { type: 'frame', from: [0, 2, 92], to: [0, 30, 86], width: 4 },
  // Pulley column and weight stack in front.
  { type: 'frame', from: [0, 0, 100], to: [0, 170, 100], width: 6 },
  { type: 'frame', from: [0, PULLEY[1], 100], to: PULLEY, width: 4 },
  { type: 'stack', at: [0, 0, 118], h: 100 },
];
function handleProps(grip: Grip): Prop[] {
  if (grip === 'v') {
    const tip = { mid: ['handR', 'handL'], dz: 6 } as const;
    return [
      { type: 'cable', from: tip, to: PULLEY, handle: 'none' },
      { type: 'bar', at: { mid: ['wristR', 'handR'] }, axis: [0, 1, 0], length: 12 },
      { type: 'bar', at: { mid: ['wristL', 'handL'] }, axis: [0, 1, 0], length: 12 },
      { type: 'frame', from: { mid: ['wristR', 'handR'], dy: 5 }, to: tip, width: 2.5 },
      { type: 'frame', from: { mid: ['wristL', 'handL'], dy: 5 }, to: tip, width: 2.5 },
    ];
  }
  if (grip === 'wide-neutral') {
    // Wide handle: a crossbar in front of the hands with an upright grip at each end.
    const tip = { mid: ['handR', 'handL'], dz: 5 } as const;
    return [
      { type: 'cable', from: tip, to: PULLEY, handle: 'none' },
      { type: 'bar', at: { mid: ['wristR', 'handR'] }, axis: [0, 1, 0], length: 12 },
      { type: 'bar', at: { mid: ['wristL', 'handL'] }, axis: [0, 1, 0], length: 12 },
      { type: 'frame', from: { mid: ['wristR', 'handR'], dy: 5, dx: -1 }, to: { mid: ['wristR', 'handR'], dy: 5, dz: 6 }, width: 2.5 },
      { type: 'frame', from: { mid: ['wristL', 'handL'], dy: 5, dx: 1 }, to: { mid: ['wristL', 'handL'], dy: 5, dz: 6 }, width: 2.5 },
      { type: 'frame', from: { mid: ['wristR', 'handR'], dy: 5, dz: 6 }, to: { mid: ['wristL', 'handL'], dy: 5, dz: 6 }, width: 2.5 },
    ];
  }
  return [
    { type: 'cable', from: { mid: ['wristR', 'handR', 'wristL', 'handL'] }, to: PULLEY, handle: 'none' },
    { type: 'bar', at: { mid: ['wristR', 'handR', 'wristL', 'handL'] }, length: grip === 'wide' ? 84 : 56 },
  ];
}
const pose = (f: Figure, view: Pose['view'], note: string, grip: Grip = 'v'): Pose =>
  f.palm('both', PALM[grip]).pose(view, { note, props: [...MACHINE, ...handleProps(grip)] });

const HANDS_UP: V3 = [0, 0.15, 1];
const START: Seat = { pitch: 12, spine: [-2, 0, 0], head: -4, protract: 12 };
const END: Seat = { pitch: -2, spine: [-2, -3, 0], head: -2, protract: -14 };
const startF = reachArms(seated(START), 'v');
const endF = pullArms(seated(END), 'v', 30, 15, [-0.3, -0.6, -1], HANDS_UP);

const start = pose(startF, 'side', 'Start: arms straight, torso leaning forward slightly from the hips with a flat back, chest up.');
const end = pose(endF, 'side', 'End: handle at the lower ribs, elbows back close to the body, shoulder blades squeezed, torso about upright.');

const roundWrong = pose(reachArms(seated({ pitch: 4, spine: [18, 14, 10], head: 16, protract: 16 }), 'v'), 'side', 'Start: reaching forward with the lower back rounded and the head down.');
const roundRight = pose(startF, 'side', 'Start: leaning forward slightly from the hips with a neutral spine, arms straight.');

const rockWrong = pose(pullArms(seated({ pitch: -28, spine: [-8, -6, 0], head: 6, protract: -14 }), 'v', 30, 15, [-0.3, -0.6, -1], HANDS_UP), 'side', 'End: torso leaning far back past vertical, using body weight to move the handle.');
const rockRight = pose(endF, 'side', 'End: torso about upright, handle pulled to the lower ribs.');

// ---- variations: full reps on the same machine, only the handle and the elbow path change.
const varWideStart = pose(reachArms(seated(START), 'wide', 58.4, 6), 'top', 'Wide overhand bar, start: arms straight, hands well outside the shoulders, palms down.', 'wide');
const varWideEnd = pose(pullArms(seated(END), 'wide', 18, 12, [-1, 0.1, -0.35], HANDS_UP), 'top', 'Wide overhand bar, end: elbows out about 80° from the torso, bar to the lower chest.', 'wide');
const varUnderStart = pose(reachArms(seated(START), 'underhand'), 'three-quarter', 'Straight bar, palms up, start: arms straight, hands about shoulder-width.', 'underhand');
const varUnderEnd = pose(
  pullArms(seated(END), 'underhand', 30, 14, [-0.2, -0.7, -1], [0, 0.1, 1]),
  'three-quarter',
  'Straight bar, palms up, end: hands about shoulder-width, elbows close to the body.',
  'underhand',
);
const varWnStart = pose(reachArms(seated(START), 'wide-neutral', 58.4, 8), 'three-quarter', 'Wide neutral handle, start: arms straight, palms facing each other, hands a little wider than the shoulders.', 'wide-neutral');
const varWnEnd = pose(
  pullArms(seated(END), 'wide-neutral', 25, 13, [-0.65, -0.3, -0.8], HANDS_UP),
  'three-quarter',
  'Wide neutral handle, end: palms facing each other, elbows about 45° out from the body, handle to the lower chest.',
  'wide-neutral',
);

export default (): Record<string, Pose> => ({
  start,
  end,
  'rounded-back-wrong': roundWrong,
  'rounded-back-right': roundRight,
  'rocking-back-wrong': rockWrong,
  'rocking-back-right': rockRight,
  'var-wide-elbows-out-start': varWideStart,
  'var-wide-elbows-out-end': varWideEnd,
  'var-underhand-bar-start': varUnderStart,
  'var-underhand-bar-end': varUnderEnd,
  'var-wide-neutral-start': varWnStart,
  'var-wide-neutral-end': varWnEnd,
});
