import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { dist3, figure, type Figure, type V3 } from '../fk3d';

/*
 * Pull-up / chin-up on a fixed bar (y = 225, z = 0, along x), hanging, no floor.
 * Overhand grip a little wider than the shoulders (wrists 30 cm from the middle). The wrist sits just under and
 * behind the bar, the knuckles wrap over its front. The figure is placed by its neck (height, fore-aft) and the
 * arms reach the bar by IK, elbows out to the sides and a little forward.
 * Start: hanging with nearly straight arms, shoulder blades set. Mid: halfway, elbows driving down.
 * End: chin over the bar, chest toward it, slight lean back, elbows down by the ribs.
 */
export const BAR = 225;

export type Grip = 'overhand' | 'underhand' | 'neutral' | 'wide';
interface GripDef {
  x: number;
  /** Wrist z (the bar is at 0). */
  z: number;
  /** Knuckle direction from the wrist. */
  hand: V3;
  /** Elbow pole for the right arm (x is mirrored for the left). */
  pole: V3;
}
export const GRIPS: Record<Grip, GripDef> = {
  overhand: { x: 30, z: -1, hand: [0, 6.5, 3.5], pole: [-1, -0.4, 0.35] },
  wide: { x: 46, z: -1, hand: [0, 6.5, 3.5], pole: [-1, -0.5, 0.2] },
  underhand: { x: 21, z: 1.2, hand: [0, 6.5, -3.5], pole: [-0.35, -0.4, 1] },
  neutral: { x: 22, z: 0, hand: [0, 1, 0], pole: [-0.55, -0.4, 1] },
};

export interface Hang {
  /** Neck (base of the neck) height and fore-aft position. */
  neck: [number, number];
  /** Whole-body tilt (negative = leaning back). */
  pitch?: number;
  spine?: [number, number, number];
  head?: number;
  /** Shrug (+) or shoulders pulled down (−). */
  elevate?: number;
  protract?: number;
  hipFlex?: number;
  knee?: number;
}

export function hang(h: Hang, grip: Grip = 'overhand'): Figure {
  const g = GRIPS[grip];
  const f = figure({ pelvis: [0, 100, 0], pitch: h.pitch ?? 0 })
    .spine({ flex: h.spine ?? [0, 0, 0] })
    .head({ flex: h.head ?? 0 })
    .shoulder('both', { elevate: h.elevate ?? 0, protract: h.protract ?? 0 })
    .leg('both', { flex: h.hipFlex ?? 6, abd: 1, knee: h.knee ?? 8, ankle: 32, toeOut: 4 });
  f.at('neck', [0, h.neck[0], h.neck[1]]);
  for (const s of ['R', 'L'] as const) {
    const sgn = s === 'R' ? -1 : 1;
    f.armTo(s, [sgn * g.x, BAR - 3.2, g.z], { pole: [sgn * -g.pole[0], g.pole[1], g.pole[2]], hand: g.hand });
  }
  // World directions (the hands point up over the bar): overhand palms face forward, underhand toward the lifter,
  // neutral toward each other.
  f.palm('both', grip === 'underhand' ? 'back' : grip === 'neutral' ? 'in' : 'forward');
  return f;
}

/** Neck height at which the arms are `reach` cm long from shoulder to wrist (keeps a start hang straight but not locked). */
export function neckForReach(h: Omit<Hang, 'neck'> & { z: number }, reach: number, grip: Grip = 'overhand'): number {
  let lo = 120;
  let hi = 230;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    const f = figure({ pelvis: [0, 100, 0], pitch: h.pitch ?? 0 })
      .spine({ flex: h.spine ?? [0, 0, 0] })
      .shoulder('both', { elevate: h.elevate ?? 0, protract: h.protract ?? 0 });
    f.at('neck', [0, m, h.z]);
    const d = dist3(f.j('shoulderR'), [-GRIPS[grip].x, BAR - 3.2, GRIPS[grip].z]);
    if (d > reach) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

export function barProps(grip: Grip): Prop[] {
  const main: Prop[] = [
    { type: 'bar', at: [0, BAR, 0], length: 130 },
    { type: 'frame', from: [-65, BAR, 0], to: [-65, BAR + 26, 22], width: 4 },
    { type: 'frame', from: [65, BAR, 0], to: [65, BAR + 26, 22], width: 4 },
  ];
  if (grip !== 'neutral') return main;
  // Parallel handles hanging from a cross beam behind the main bar.
  return [
    { type: 'frame', from: [-65, BAR + 8, -18], to: [65, BAR + 8, -18], width: 4 },
    { type: 'frame', from: [-65, BAR + 8, -18], to: [-65, BAR + 30, -18], width: 4 },
    { type: 'frame', from: [65, BAR + 8, -18], to: [65, BAR + 30, -18], width: 4 },
    { type: 'frame', from: [-22, BAR + 8, -18], to: [-22, BAR, -14], width: 3 },
    { type: 'frame', from: [22, BAR + 8, -18], to: [22, BAR, -14], width: 3 },
    { type: 'bar', at: [-22, BAR, 0], axis: [0, 0, 1], length: 28 },
    { type: 'bar', at: [22, BAR, 0], axis: [0, 0, 1], length: 28 },
  ];
}

export const pose = (f: Figure, view: Pose['view'], note: string, grip: Grip = 'overhand', marks?: Mark[]): Pose =>
  f.pose(view, { note, floor: false, props: barProps(grip), marks });

const START: Omit<Hang, 'neck'> & { z: number } = { z: -2, pitch: -2, spine: [-2, 0, 0], head: 0, elevate: 4, protract: -4, hipFlex: 6, knee: 8 };
const startF = hang({ ...START, neck: [neckForReach(START, 57.8), START.z] });
const MID: Hang = { neck: [196, -9], pitch: -8, spine: [-2, -2, 0], head: 0, elevate: -6, protract: -10, hipFlex: 6, knee: 12 };
const midF = hang(MID);
const TOP: Hang = { neck: [216.5, -13], pitch: -11, spine: [-2, -4, 2], head: 2, elevate: -10, protract: -12, hipFlex: 4, knee: 14 };
const endF = hang(TOP);

const start = pose(startF, 'front', 'Start: hanging with straight arms, hands a little wider than the shoulders, shoulder blades set.');
const mid = pose(midF, 'front', 'Halfway: elbows driving down and out, shoulders pulled down.');
const end = pose(endF, 'front', 'Top: chin over the bar, elbows down by the ribs, shoulders pulled down.');

// ---- swinging (side view, halfway up)
const swingWrong = pose(
  hang({ neck: [194, -7], pitch: 14, spine: [-22, -16, -4], head: -8, elevate: -4, protract: -8, hipFlex: 55, knee: 45 }),
  'side',
  'Halfway up: legs kicked forward, lower back arched, body swinging.',
);
const swingRight = pose(midF, 'side', 'Halfway up: body still and slightly hollow, legs together under the hips.');

// ---- neck craning (side view, top)
const craneWrong = pose(
  hang({ neck: [215, -1], pitch: -8, spine: [-2, 2, 22], head: -60, elevate: 2, protract: 2, hipFlex: 12, knee: 14 }),
  'side',
  'Top: neck pushed forward under the bar and the head tipped far back, chin jutting over the bar, chest well below it.',
);
const craneRight = pose(endF, 'side', 'Top: neck long, chest pulled up toward the bar, chin just over it.');

// ---- grip variations: full reps (start hang, halfway, top), front view like the main animation.
function gripRep(grip: Grip, top: Hang, half: Hang, what: string): Record<string, Pose> {
  const st = { ...START, z: top.neck[1] + 11 };
  return {
    start: pose(hang({ ...st, neck: [neckForReach(st, 57.8, grip), st.z] }, grip), 'front', `${what}, start: hanging with straight arms.`, grip),
    mid: pose(hang(half, grip), 'front', `${what}, halfway: elbows driving down.`, grip),
    end: pose(hang(top, grip), 'front', `${what}, top: chin over the bar.`, grip),
  };
}
const varUnder = gripRep(
  'underhand',
  { ...TOP, neck: [217, -10] },
  { ...MID, neck: [196, -7] },
  'Chin-up (palms facing you, hands about shoulder-width, elbows in front of the ribs)',
);
const varNeutral = gripRep('neutral', { ...TOP, neck: [217, -11] }, { ...MID, neck: [196, -8] }, 'Neutral grip (palms facing each other on parallel handles)');
const varWide = gripRep(
  'wide',
  { ...TOP, neck: [214, -10], pitch: -8 },
  { ...MID, neck: [194, -8] },
  'Wide overhand (hands about 1.5-2 times shoulder width, elbows out to the sides)',
);
const vars = (id: string, r: Record<string, Pose>): Record<string, Pose> =>
  Object.fromEntries(Object.entries(r).map(([k, v]) => [`var-${id}-${k}`, v]));

export default (): Record<string, Pose> => ({
  start,
  mid,
  end,
  'swinging-wrong': swingWrong,
  'swinging-right': swingRight,
  'neck-craning-wrong': craneWrong,
  'neck-craning-right': craneRight,
  ...vars('underhand', varUnder),
  ...vars('neutral', varNeutral),
  ...vars('wide-overhand', varWide),
});
