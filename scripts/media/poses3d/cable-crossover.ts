import type { Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, madd3, mul3, norm3, type Figure, type V3 } from '../fk3d';

/*
 * Cable crossover (standard: high to low). Two towers 210 cm apart, about 40 cm behind the lifter, who stands in a
 * staggered stance (right foot forward) leaning ~10° forward from the hips, chest up. The elbows keep a soft bend of
 * ~30°, so each wrist stays 57 cm from its shoulder and travels on a sphere around it: out wide and up toward the
 * pulleys at the start, together in front of the lower chest at the end. The arms turn a long way, so there is a mid
 * keyframe. Variations change only the pulley height and where the hands meet.
 */
const DEG = Math.PI / 180;
const TOWER_X = 105;
const TOWER_Z = -40;
const HIGH = 205;
const LOW = 22;
const SHOULDER_H = 140;
const reach = (bend: number) => Math.sqrt(33 * 33 + 26 * 26 + 2 * 33 * 26 * Math.cos(bend * DEG));
const mx = (v: V3): V3 => [-v[0], v[1], v[2]];

function slerp(a: V3, b: V3, g: number): V3 {
  const A = norm3(a);
  const B = norm3(b);
  const d = Math.acos(Math.max(-1, Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2])));
  const s = Math.sin(d);
  return add3(mul3(A, Math.sin((1 - g) * d) / s), mul3(B, Math.sin(g * d) / s));
}

interface Body {
  flex?: [number, number, number];
  protract?: number;
  elevate?: number;
  head?: number;
}

/** Right-arm wrist direction and elbow pole (world; the left arm mirrors). `bend` 0 = elbows locked straight. */
function lifter(dir: V3, pole: V3, b: Body = {}, bend = 30): Figure {
  const f = figure({ pelvis: [0, 90, -1], pitch: 10 })
    .spine({ flex: b.flex ?? [2, 2, 0] })
    .head({ flex: b.head ?? -10 })
    .shoulder('both', { protract: b.protract ?? -8, elevate: b.elevate ?? 0 })
    .legTo('R', [-13, 7, 20], { foot: 'flat', toeOut: 10 })
    .legTo('L', [13, 7, -22], { foot: 'flat', toeOut: 10 });
  const r = reach(bend) - (bend === 0 ? 0.02 : 0);
  for (const s of ['R', 'L'] as const) {
    const d = s === 'R' ? norm3(dir) : mx(norm3(dir));
    const p = s === 'R' ? pole : mx(pole);
    f.armTo(s, madd3(f.j(`shoulder${s}`), d, r), { pole: p });
  }
  return f;
}

function towers(pulleyY: number): Prop[] {
  const out: Prop[] = [];
  for (const sgn of [-1, 1]) {
    out.push({ type: 'frame', from: [sgn * TOWER_X, 0, TOWER_Z], to: [sgn * TOWER_X, 215, TOWER_Z], width: 5 });
    out.push({ type: 'frame', from: [sgn * TOWER_X, pulleyY, TOWER_Z], to: [sgn * (TOWER_X - 6), pulleyY, TOWER_Z], width: 3 });
    out.push({ type: 'box', at: [sgn * TOWER_X, 0, TOWER_Z], size: [14, 3, 30] });
  }
  out.push(
    { type: 'cable', from: { mid: ['wristR', 'handR'] }, to: [-(TOWER_X - 6), pulleyY, TOWER_Z], handle: 'single' },
    { type: 'cable', from: { mid: ['wristL', 'handL'] }, to: [TOWER_X - 6, pulleyY, TOWER_Z], handle: 'single' },
  );
  return out;
}

const make = (f: Figure, view: Pose['view'], note: string, pulleyY = HIGH): Pose => f.pose(view, { note, props: towers(pulleyY) });

// High to low: open (up and out toward the pulleys) → closed (together in front of the lower chest).
const OPEN: V3 = [-53, 21, -8];
const OPEN_POLE: V3 = [0, -1, -0.4];
const CLOSED: V3 = [12, -27, 48];
const CLOSED_POLE: V3 = [-0.7, -0.4, -0.2];
const MID_G = 0.62;
const midDir = slerp(OPEN, CLOSED, MID_G);
const midPole = norm3(add3(mul3(norm3(OPEN_POLE), 1 - MID_G), mul3(norm3(CLOSED_POLE), MID_G)));

const startF = lifter(OPEN, OPEN_POLE);
const endF = lifter(CLOSED, CLOSED_POLE);
const start = make(startF, 'front', 'Start: staggered stance, slight forward lean, arms up and out toward the high pulleys, elbows softly bent.');
const mid = make(lifter(midDir, midPole), 'front', 'Most of the way: arms sweeping forward and down in a wide arc, same elbow bend.');
const end = make(endF, 'front', 'End: hands together in front of the lower chest, same soft elbow bend.');

// Locked elbows (front view, start).
const lockedWrong = make(lifter(OPEN, OPEN_POLE, {}, 0), 'front', 'Start: arms out wide with the elbows locked straight.');
const lockedRight = make(startF, 'front', 'Start: arms out wide, elbows softly bent and kept at that angle.');

// Shoulders rolling forward (side view, end).
const roundWrong = make(
  lifter(CLOSED, CLOSED_POLE, { flex: [6, 16, 24], protract: 24, elevate: 6, head: -22 }),
  'side',
  'End: upper back hunched, shoulders rolled forward, chest caved in, head poking forward.',
);
const roundRight = make(endF, 'side', 'End: slight forward lean from the hips, chest up, shoulders down and back.');

// Variations: pulley height (end keyframes).
const varHigh = make(endF, 'front', 'High to low, end: pulleys above head height, hands meet in front of the lower chest, arms angled down.');
const varLow = make(
  lifter([12, 8, 54], [-0.75, -0.6, 0]),
  'front',
  'Low to high, end: pulleys near the floor, hands meet in front of the upper chest, arms angled up.',
  LOW,
);
const varMid = make(
  lifter([13, -4, 55], [-0.85, -0.35, 0]),
  'front',
  'Pulleys at shoulder height, end: hands meet straight in front of the chest, arms and cables about level.',
  SHOULDER_H,
);

export default (): Record<string, Pose> => ({
  start,
  mid,
  end,
  'elbows-locked-wrong': lockedWrong,
  'elbows-locked-right': lockedRight,
  'shoulders-rolling-forward-wrong': roundWrong,
  'shoulders-rolling-forward-right': roundRight,
  'var-high-to-low': varHigh,
  'var-low-to-high': varLow,
  'var-mid-height': varMid,
});
