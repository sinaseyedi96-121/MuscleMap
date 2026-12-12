import type { Pose, Prop } from '../../../src/schema/pose';
import { dist3, figure, type Figure, type V3 } from '../fk3d';

/*
 * Machine-assisted pull-up: kneeling on the machine's knee pad (knees bent about 90°, shins pointing back), hanging
 * from handles at y = 225 (z = 0). The pad rides on a lever that rises with the body. Two uprights behind the lifter
 * carry the top beam and the handles; the weight stack stands behind; a step on each side.
 * Overhand handles run from x = 20 to 50 (wrists at 31); neutral handles (front to back) hang inside them at x = ±14.
 */
const HANDLE_Y = 225;
type Grip = 'overhand' | 'underhand' | 'neutral';
const GRIPS: Record<Grip, { x: number; y: number; z: number; hand: V3; pole: V3 }> = {
  overhand: { x: 31, y: HANDLE_Y, z: -1, hand: [0, 6.5, 3.5], pole: [-1, -0.4, 0.35] },
  underhand: { x: 22, y: HANDLE_Y, z: 1.2, hand: [0, 6.5, -3.5], pole: [-0.35, -0.4, 1] },
  neutral: { x: 14, y: HANDLE_Y - 4, z: 0, hand: [0, 1, 0], pole: [-0.45, -0.4, 1] },
};

interface Hang {
  neck?: [number, number];
  /** For a hang: arm length from shoulder to wrist (solves the neck height). */
  reach?: number;
  z?: number;
  pitch?: number;
  spine?: [number, number, number];
  head?: number;
  elevate?: number;
  protract?: number;
}

function body(h: Hang): Figure {
  return figure({ pelvis: [0, 100, 0], pitch: h.pitch ?? 0 })
    .spine({ flex: h.spine ?? [0, 0, 0] })
    .head({ flex: h.head ?? 0 })
    .shoulder('both', { elevate: h.elevate ?? 0, protract: h.protract ?? 0 })
    // Kneeling: thighs nearly in line with the trunk, knees bent ~90°, shins back, toes pointed.
    .leg('both', { flex: 8, abd: 3, knee: 92, ankle: 30, toeOut: 4 });
}

function hang(h: Hang, grip: Grip = 'overhand'): Figure {
  const g = GRIPS[grip];
  const wristR: V3 = [-g.x, g.y - 3.2, g.z];
  let neck = h.neck;
  if (!neck) {
    let lo = 120;
    let hi = 230;
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2;
      const f = body(h).at('neck', [0, m, h.z ?? -2]);
      if (dist3(f.j('shoulderR'), wristR) > (h.reach ?? 57.8)) lo = m;
      else hi = m;
    }
    neck = [(lo + hi) / 2, h.z ?? -2];
  }
  const f = body(h).at('neck', [0, neck[0], neck[1]]);
  for (const s of ['R', 'L'] as const) {
    const sgn = s === 'R' ? -1 : 1;
    f.armTo(s, [sgn * g.x, g.y - 3.2, g.z], { pole: [sgn * -g.pole[0], g.pole[1], g.pole[2]], hand: g.hand });
  }
  // Hands point up over the handles: overhand palms face forward, underhand toward the lifter, neutral each other.
  f.palm('both', grip === 'underhand' ? 'back' : grip === 'neutral' ? 'in' : 'forward');
  return f;
}

const KNEES = ['kneeR', 'kneeL'] as const;
const MACHINE: Prop[] = [
  // Uprights, top beam, handle arms, overhand handles, neutral handles.
  { type: 'frame', from: [-38, 0, -48], to: [-38, 240, -48], width: 6 },
  { type: 'frame', from: [38, 0, -48], to: [38, 240, -48], width: 6 },
  { type: 'frame', from: [-50, 240, -48], to: [50, 240, -48], width: 6 },
  { type: 'frame', from: [-38, 240, -48], to: [-52, HANDLE_Y, 0], width: 4 },
  { type: 'frame', from: [38, 240, -48], to: [52, HANDLE_Y, 0], width: 4 },
  { type: 'bar', at: [-35, HANDLE_Y, 0], length: 34 },
  { type: 'bar', at: [35, HANDLE_Y, 0], length: 34 },
  { type: 'frame', from: [-14, 240, -48], to: [-14, HANDLE_Y - 4, -10], width: 3 },
  { type: 'frame', from: [14, 240, -48], to: [14, HANDLE_Y - 4, -10], width: 3 },
  { type: 'bar', at: [-14, HANDLE_Y - 4, -2], axis: [0, 0, 1], length: 18 },
  { type: 'bar', at: [14, HANDLE_Y - 4, -2], axis: [0, 0, 1], length: 18 },
  // Steps on both sides, base, weight stack.
  { type: 'box', at: [-44, 0, -20], size: [18, 50, 34] },
  { type: 'box', at: [44, 0, -20], size: [18, 50, 34] },
  { type: 'frame', from: [0, 2, -70], to: [0, 2, 10], width: 5 },
  { type: 'stack', at: [0, 0, -66], h: 100 },
  // Knee pad under the knees and shins, on a lever pivoting low at the back.
  { type: 'pad', from: { mid: [...KNEES], dy: -8, dz: 9 }, to: { mid: ['ankleR', 'ankleL'], dy: -8, dz: 4 }, thickness: 7, width: 42, widthAxis: [1, 0, 0] },
  { type: 'frame', from: { mid: [...KNEES], dy: -12, dz: -8 }, to: [0, 30, -48], width: 4 },
];

const pose = (f: Figure, view: Pose['view'], note: string): Pose => f.pose(view, { note, props: MACHINE });

const TOP: Hang = { neck: [216.5, -13], pitch: -10, spine: [-2, -4, 2], head: 2, elevate: -10, protract: -12 };
const startF = hang({ reach: 57.8, z: -2, pitch: -2, spine: [-2, 0, 0], elevate: -6, protract: -6 });
const endF = hang(TOP);

const start = pose(startF, 'side', 'Start: kneeling on the pad, hanging from the handles with straight arms, shoulders pulled down.');
const end = pose(endF, 'side', 'Top: chin over the handles, elbows driven down beside the ribs; the pad has risen with the body.');

// Shoulders shrugged at the bottom (front view): passive hang, shoulders up by the ears, head sunk between the arms.
const shrugWrong = pose(hang({ reach: 58.5, z: -2, pitch: -2, elevate: 26, protract: 4, head: 8 }), 'front', 'Bottom: arms straight, shoulders hiked up to the ears, head sunk between the arms.');
const shrugRight = pose(startF, 'front', 'Bottom: arms straight, shoulders pulled down and slightly back, neck long.');

// Neck craning at the top (side view).
const craneWrong = pose(
  hang({ neck: [215, -1], pitch: -8, spine: [-2, 2, 22], head: -60, elevate: 2, protract: 2 }),
  'side',
  'Top: neck pushed forward and the head tipped far back, chin reaching over the handles, chest well below the hands.',
);
const craneRight = pose(endF, 'side', 'Top: head neutral, chest pulled close to the handles.');

// Grip variations: full reps, front view (palms and wrists face the camera or each other).
const START_H: Hang = { reach: 57.8, z: -2, pitch: -2, spine: [-2, 0, 0], elevate: -6, protract: -6 };
const varUnderStart = pose(hang(START_H, 'underhand'), 'front', 'Underhand grip, start: hanging with straight arms, palms facing you, hands about shoulder-width.');
const varUnderEnd = pose(hang({ ...TOP, neck: [217, -10] }, 'underhand'), 'front', 'Underhand grip, top: palms facing you, elbows in front of the ribs.');
const varNeutralStart = pose(hang(START_H, 'neutral'), 'front', 'Neutral grip, start: hanging from the parallel handles with straight arms, palms facing each other.');
const varNeutralEnd = pose(hang({ ...TOP, neck: [214, -10] }, 'neutral'), 'front', 'Neutral grip, top: palms facing each other, elbows in front of the body.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'shoulders-shrugged-wrong': shrugWrong,
  'shoulders-shrugged-right': shrugRight,
  'neck-craning-wrong': craneWrong,
  'neck-craning-right': craneRight,
  'var-underhand-start': varUnderStart,
  'var-underhand-end': varUnderEnd,
  'var-neutral-start': varNeutralStart,
  'var-neutral-end': varNeutralEnd,
});
