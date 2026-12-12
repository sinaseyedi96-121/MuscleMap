import type { Pose, Prop } from '../../../src/schema/pose';
import { dist3, figure, type Figure, type V3 } from '../fk3d';

/*
 * Seated machine row (selectorized): seat pad top y = 46, a vertical chest pad in front of the sternum, feet flat on
 * the floor. Each handle hangs from its own lever that pivots on the frame above (pivots at x = ±21, y = 166,
 * z = 36), so a handle always stays on the same arc (radius R). Vertical handles (palms facing each other).
 * Start: arms straight forward at lower-chest height, shoulder blades spread. End: handles beside the lower chest,
 * elbows driven back past the torso, shoulder blades squeezed, chest still on the pad.
 */
const PELVIS: V3 = [0, 55, 0];
const PIVOT_Y = 166;
const PIVOT_Z = 36;
const LEVER_X = 21;
const R = 74;
/** Handle height on its arc for a given z. */
const arcY = (z: number) => PIVOT_Y - Math.sqrt(R * R - (z - PIVOT_Z) ** 2);

interface Seat {
  pitch?: number;
  spine?: [number, number, number];
  head?: number;
  protract?: number;
  elevate?: number;
}
function seated(s: Seat): Figure {
  const f = figure({ pelvis: PELVIS, pitch: s.pitch ?? 0 })
    .spine({ flex: s.spine ?? [0, 0, 0] })
    .head({ flex: s.head ?? 0 })
    .shoulder('both', { protract: s.protract ?? 0, elevate: s.elevate ?? 0 });
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    f.legTo(side, [sgn * 17, 7, 38], { foot: 'flat', toeOut: 10, pole: [sgn * 0.3, 0.3, 1] });
  }
  return f;
}

type Arm = { z: number; x?: number; pole?: V3; hand?: V3 };
/** Wrist on its lever arc at fore-aft position z. */
function grip(f: Figure, side: 'R' | 'L', a: Arm): Figure {
  const sgn = side === 'R' ? -1 : 1;
  const pole = a.pole ?? [-0.3, -0.4, -1];
  return f.armTo(side, [sgn * (a.x ?? LEVER_X), arcY(a.z), a.z], { pole: [-sgn * pole[0], pole[1], pole[2]], hand: a.hand ?? [0, 0.15, 1] });
}
/** Arms straight forward: the z on the arc where the wrist is `reach` cm from the shoulder. */
function reachZ(f: Figure, side: 'R' | 'L', reach = 58.2, x = LEVER_X): number {
  const sgn = side === 'R' ? -1 : 1;
  const sh = f.j(`shoulder${side}`);
  let lo = sh[2];
  let hi = PIVOT_Z + R - 1;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (dist3([sgn * x, arcY(m), m], sh) < reach) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

const SEAT_TOP = 46;
const PAD_Z = 17; // chest pad centre line (thickness 8: surface at z = 13)
const MACHINE: Prop[] = [
  { type: 'pad', from: [0, SEAT_TOP - 4, -18], to: [0, SEAT_TOP - 4, 22], thickness: 8, width: 38 },
  { type: 'frame', from: [0, SEAT_TOP - 8, 2], to: [0, 2, 2], width: 5 },
  { type: 'frame', from: [0, 2, -20], to: [0, 2, 104], width: 6 },
  // Chest pad on its post.
  { type: 'pad', from: [0, 84, PAD_Z], to: [0, 120, PAD_Z], thickness: 8, width: 30 },
  { type: 'frame', from: [0, 92, PAD_Z + 4], to: [0, 92, 76], width: 4 },
  // Main column, top arm with the lever pivots, weight stack in front.
  { type: 'frame', from: [0, 0, 76], to: [0, 172, 76], width: 7 },
  { type: 'frame', from: [0, PIVOT_Y + 4, 76], to: [0, PIVOT_Y + 4, PIVOT_Z], width: 6 },
  { type: 'frame', from: [-LEVER_X - 3, PIVOT_Y, PIVOT_Z], to: [LEVER_X + 3, PIVOT_Y, PIVOT_Z], width: 5 },
  { type: 'stack', at: [0, 0, 96], h: 100 },
];
/** Levers from each pivot down to the handle, plus the handle grip itself. */
function handles(kind: 'vertical' | 'horizontal'): Prop[] {
  return (['R', 'L'] as const).flatMap((s) => {
    const sgn = s === 'R' ? -1 : 1;
    const at = { mid: [`wrist${s}`, `hand${s}`] } as const;
    const pivot: V3 = [sgn * LEVER_X, PIVOT_Y, PIVOT_Z];
    if (kind === 'vertical') {
      return [
        { type: 'frame', from: pivot, to: { ...at, dy: 7 }, width: 4 },
        { type: 'bar', at, axis: [0, 1, 0], length: 14 },
      ] as Prop[];
    }
    return [
      { type: 'frame', from: pivot, to: { ...at, dx: -sgn * 7 }, width: 4 },
      { type: 'bar', at, axis: [1, 0, 0], length: 16 },
    ] as Prop[];
  });
}
/** Vertical handles: palms facing each other; horizontal handles: palms down. */
const pose = (f: Figure, view: Pose['view'], note: string, kind: 'vertical' | 'horizontal' = 'vertical'): Pose =>
  f.palm('both', kind === 'vertical' ? 'in' : 'down').pose(view, { note, props: [...MACHINE, ...handles(kind)] });

const START: Seat = { pitch: 2, spine: [-2, 0, 2], head: -2, protract: 14 };
const END: Seat = { pitch: 0, spine: [-2, -2, 0], head: -2, protract: -14 };
const END_Z = 6;

const startF = seated(START);
for (const s of ['R', 'L'] as const) grip(startF, s, { z: reachZ(startF, s), pole: [-0.4, -1, 0] });
const rowed = (s: Seat) => {
  const f = seated(s);
  for (const side of ['R', 'L'] as const) grip(f, side, { z: END_Z });
  return f;
};
const endF = rowed(END);

const start = pose(startF, 'side', 'Start: chest on the pad, arms straight forward at lower-chest height on the vertical handles, shoulder blades spread.');
const end = pose(endF, 'side', 'End: handles beside the lower chest, elbows driven back past the torso, shoulder blades squeezed, chest on the pad.');

const offWrong = pose(rowed({ pitch: -17, spine: [-6, -4, 0], head: 2, protract: -14 }), 'side', 'End: torso leaning back about 17° away from the pad, chest well off it.');
const offRight = pose(endF, 'side', 'End: chest on the pad, torso upright.');

const shrugWrong = pose(rowed({ ...END, elevate: 24, head: 4 }), 'side', 'End: shoulders hiked up toward the ears, neck shortened.');
const shrugRight = pose(endF, 'side', 'End: shoulders down, elbows back.');

// Wide horizontal handles, palms down, elbows out.
const wideStartF = seated(START);
for (const s of ['R', 'L'] as const) grip(wideStartF, s, { z: reachZ(wideStartF, s, 58.2, 33), x: 33, pole: [-1, -0.3, 0], hand: [0, 0, 1] });
const wideF = seated(END);
for (const s of ['R', 'L'] as const) grip(wideF, s, { z: 9, x: 33, pole: [-1, 0.25, -0.3], hand: [0, 0, 1] });
const varWideStart = pose(wideStartF, 'top', 'Wide horizontal handles, palms down, start: arms straight forward, hands wide.', 'horizontal');
const varWideEnd = pose(wideF, 'top', 'Wide horizontal handles, palms down, end: elbows out about 80° from the torso.', 'horizontal');

// One arm: right arm rows while the left holds its handle with the arm straight forward.
const oneArm = (rowed: boolean) => {
  const f = seated({ ...START, protract: 0, spine: [-2, 0, 0] });
  f.shoulder('R', { protract: rowed ? -14 : 14 });
  f.shoulder('L', { protract: 14 });
  if (rowed) grip(f, 'R', { z: END_Z });
  else grip(f, 'R', { z: reachZ(f, 'R'), pole: [-0.4, -1, 0] });
  grip(f, 'L', { z: reachZ(f, 'L'), pole: [-0.4, -1, 0] });
  return f;
};
const varOneStart = pose(oneArm(false), 'three-quarter', 'One arm, start: both arms straight forward on the handles.');
const varOneEnd = pose(oneArm(true), 'three-quarter', 'One arm, end: right arm rowed back, left arm straight forward holding its handle.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'chest-off-pad-wrong': offWrong,
  'chest-off-pad-right': offRight,
  'shrugging-wrong': shrugWrong,
  'shrugging-right': shrugRight,
  'var-wide-handles-start': varWideStart,
  'var-wide-handles-end': varWideEnd,
  'var-one-arm-start': varOneStart,
  'var-one-arm-end': varOneEnd,
});
