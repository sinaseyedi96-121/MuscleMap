import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure, type V3 } from '../fk3d';

/*
 * Trap-bar (hex-bar) deadlift. The lifter stands inside the hexagon, feet hip-width, the handles (31 cm either side of
 * the middle) beside the middle of the feet (z = 6). Palms face in, arms straight. Large plates: on the floor the
 * handles are 22.5 cm up; the wrist sits 3.5 cm above the handle.
 *
 * A pose is given the hip height, the handle height, spine / head angles and knee direction. The hips' fore-aft
 * position and the trunk lean are solved so the straight arms reach the handles and the shoulders sit `ahead` cm in
 * front of them (slightly in front at the floor).
 */
const DEG = Math.PI / 180;
const HANDLE_Z = 6;
const HANDLE_X = 31;
const FLOOR_Y = 22.5;
const ARM = 58.4;
const ANKLE_X = 12;
const TOE_OUT = 10;

interface Setup {
  hipY: number;
  /** Handle height (centre); FLOOR_Y = plates on the floor. */
  handleY?: number;
  spine?: [number, number, number];
  head?: number;
  ahead?: number;
  knees?: 'in';
}

function build(s: Setup, hipZ: number, pitch: number): Figure {
  const f = figure({ pelvis: [0, s.hipY, hipZ], pitch })
    .spine({ flex: s.spine ?? [-2, -2, 0] })
    .head({ flex: s.head ?? 0 })
    .shoulder('both', { protract: 4, elevate: -10 });
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const toe: V3 = [sgn * Math.sin(TOE_OUT * DEG), 0, Math.cos(TOE_OUT * DEG)];
    f.legTo(side, [sgn * ANKLE_X, 7, 0], { foot: 'flat', toeOut: TOE_OUT, pole: s.knees === 'in' ? [-sgn * 0.3, 0, 1] : toe });
  }
  const hy = (s.handleY ?? FLOOR_Y) + 3.5;
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    f.armTo(side, [sgn * HANDLE_X, hy, HANDLE_Z], { pole: [sgn * 0.4, 0, -1], hand: [0, -1, 0] });
  }
  // Handles run front to back: neutral grip, palms facing in.
  f.palm('both', 'in');
  return f;
}

/** Shoulder-to-wrist distance for the right arm. */
function reach(f: Figure, s: Setup): number {
  const p = f.j('shoulderR');
  const w: V3 = [-HANDLE_X, (s.handleY ?? FLOOR_Y) + 3.5, HANDLE_Z];
  return Math.hypot(p[0] - w[0], p[1] - w[1], p[2] - w[2]);
}

/** Lean that makes the arms exactly long enough, for a hip position. */
function leanFor(s: Setup, hipZ: number): number {
  let lo = -10;
  let hi = 95;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    // Leaning further forward brings the shoulders down toward the handles.
    if (reach(build1(s, hipZ, m), s) > ARM) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}
/** Body without arms (arms are only placed once the lean is known). */
function build1(s: Setup, hipZ: number, pitch: number): Figure {
  return figure({ pelvis: [0, s.hipY, hipZ], pitch })
    .spine({ flex: s.spine ?? [-2, -2, 0] })
    .head({ flex: s.head ?? 0 })
    .shoulder('both', { protract: 4, elevate: -10 });
}

function solve(s: Setup): Figure {
  const ahead = s.ahead ?? 3;
  let lo = -45;
  let hi = 15;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    const f = build1(s, m, leanFor(s, m));
    // Moving the hips forward moves the shoulders forward.
    const shZ = f.frame('chest').o[2];
    if (shZ - HANDLE_Z > ahead) hi = m;
    else lo = m;
  }
  const z = (lo + hi) / 2;
  return build(s, z, leanFor(s, z));
}

const bar = (f: Figure): Prop => {
  const w = f.j('wristR');
  return { type: 'trapbar', at: [0, w[1] - 3.5, HANDLE_Z], plates: 'large' };
};
const pose = (f: Figure, view: Pose['view'], note: string, x: { marks?: Mark[]; props?: Prop[] } = {}): Pose =>
  f.pose(view, { note, props: [bar(f), ...(x.props ?? [])], marks: x.marks });

const START: Setup = { hipY: 64, spine: [-3, -2, 0], head: -12, ahead: 3 };
const startF = solve(START);
const start = pose(startF, 'side', 'Start: inside the trap bar, hips back and knees bent, back flat, chest up, shoulders slightly in front of the handles, arms straight.');

// Lockout: standing tall, arms hanging straight, bar beside the thighs.
const endF = figure({ pelvis: [0, 93.5, 4], pitch: 0 }).spine({ flex: [0, 0, 0] }).head({ flex: 0 }).shoulder('both', { protract: -4, elevate: -2 });
for (const side of ['R', 'L'] as const) {
  const sgn = side === 'R' ? -1 : 1;
  endF.legTo(side, [sgn * ANKLE_X, 7, 0], { foot: 'flat', toeOut: TOE_OUT });
}
{
  const sh = endF.j('shoulderR');
  const dx = HANDLE_X - Math.abs(sh[0]);
  const wy = sh[1] - Math.sqrt(ARM * ARM - dx * dx - (HANDLE_Z - sh[2]) ** 2);
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    endF.armTo(side, [sgn * HANDLE_X, wy, HANDLE_Z], { pole: [sgn * 0.4, 0, -1], hand: [0, -1, 0] });
  }
  endF.palm('both', 'in');
}
const end = pose(endF, 'side', 'Top: standing tall, hips and knees straight, bar hanging at arm’s length beside the thighs.');

// Rounded back at the start: lower back rounded, hips low and tucked, head down.
const roundWrong = pose(solve({ hipY: 58, spine: [22, 18, 12], head: 14, ahead: 6 }), 'side', 'Start: lower back rounded, hips low and tucked under, head down.');
const roundRight = pose(startF, 'side', 'Start: back flat, chest up, hips back.');

// Hips shooting up, just after lift-off (bar 3 cm off the floor).
const LIFT = FLOOR_Y + 3;
const shootWrong = pose(solve({ hipY: 82, handleY: LIFT, spine: [2, 2, 2], head: -20, ahead: 8 }), 'side', 'Just after lift-off: knees almost straight, hips high, torso tipped forward near horizontal.');
const shootRight = pose(solve({ ...START, hipY: 67, handleY: LIFT }), 'side', 'Just after lift-off: hips and shoulders rising together, torso angle as at the start.');

// Knees caving, front view, mid-lift.
const MID: Setup = { hipY: 80, handleY: 48, spine: [-2, -2, 0], head: -8, ahead: 2 };
const caveWrong = pose(solve({ ...MID, knees: 'in' }), 'front', 'Mid-lift: both knees collapsed inward, well inside the feet.', {
  marks: [
    { type: 'arrow', from: { joint: 'kneeR', dx: -22 }, to: { joint: 'kneeR', dx: -7 } },
    { type: 'arrow', from: { joint: 'kneeL', dx: 22 }, to: { joint: 'kneeL', dx: 7 } },
  ],
});
const caveRight = pose(solve(MID), 'front', 'Mid-lift: knees in line with the toes.');

// ---- high handles: the grips sit 6 cm above the frame (drawn as raised handles on the hexagon).
const RAISE = 6;
const highF = solve({ hipY: 70, handleY: FLOOR_Y + RAISE, spine: [-3, -2, 0], head: -12, ahead: 3 });
/** Trap bar whose frame centre is at `frameY`, with raised grips RAISE cm above it. */
const raisedBar = (frameY: number): Prop[] => [
  { type: 'trapbar', at: [0, frameY, HANDLE_Z], plates: 'large' },
  ...[-1, 1].flatMap((sgn) => [
    { type: 'frame', from: [sgn * HANDLE_X, frameY + RAISE, HANDLE_Z - 10], to: [sgn * HANDLE_X, frameY + RAISE, HANDLE_Z + 10], width: 3.2 } as Prop,
    { type: 'frame', from: [sgn * HANDLE_X, frameY, HANDLE_Z - 10], to: [sgn * HANDLE_X, frameY + RAISE, HANDLE_Z - 10], width: 3 } as Prop,
    { type: 'frame', from: [sgn * HANDLE_X, frameY, HANDLE_Z + 10], to: [sgn * HANDLE_X, frameY + RAISE, HANDLE_Z + 10], width: 3 } as Prop,
  ]),
];
const varHigh = highF.pose('side', {
  note: 'High handles, start: hands on the raised handles (about 6 cm higher), hips and knees bent less, torso a little more upright.',
  props: raisedBar(FLOOR_Y),
});
const varHighTop = endF.pose('side', {
  note: 'High handles, top: standing tall, the bar (raised handles) at arm’s length.',
  props: raisedBar(endF.j('wristR')[1] - 3.5 - RAISE),
});
// Handle height: both cards loop top -> start position, so the still (the end keyframe) shows the start position,
// where the handle height matters.
const varLowTop = pose(endF, 'side', 'Low handles, top: standing tall, bar at arm’s length.');
const varLow = pose(startF, 'side', 'Low handles, start: hands on the handles level with the frame, hips back and knees bent.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'rounded-back-wrong': roundWrong,
  'rounded-back-right': roundRight,
  'hips-shooting-up-wrong': shootWrong,
  'hips-shooting-up-right': shootRight,
  'knees-caving-wrong': caveWrong,
  'knees-caving-right': caveRight,
  'var-low-handles-start': varLowTop,
  'var-low-handles-end': varLow,
  'var-high-handles-start': varHighTop,
  'var-high-handles-end': varHigh,
});
