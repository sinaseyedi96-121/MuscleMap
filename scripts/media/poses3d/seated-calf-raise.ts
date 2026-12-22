import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, madd3, norm3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Seated calf raise machine. Hips on the seat (hip joints y = 58, z = −44), balls of the feet on the back edge of a
 * 12 cm footplate (toe points fixed at y = 14.5, z = 19), heels hanging off, shins about vertical. The knee pad lies
 * across the lower thighs just above the knees and rises with them; its lever runs to the machine column in front.
 * Hands rest on the pad. The foot pivots on its front point (no toe joint).
 */
const DEG = Math.PI / 180;
const HIP: V3 = [0, 58, -44];
const TOE_Y = 14.5;
const TOE_Z = 19;
const FOOT_X = 10;

interface Setup {
  foot: number;
  toes?: number;
  pitch?: number;
  spine?: [number, number, number];
  head?: number;
  /** Knee pad between these fractions along knee → hip. */
  pad?: [number, number];
}

/**
 * Ankle and foot direction. The ankle (and so the hips, knees and shins) is always where it is with the feet straight
 * (toes out 8°): turning the toes in or out turns only the foot about the shin (the knee pad holds the knees), so the
 * balls of the feet move a little along the plate instead of the knees swinging in or out.
 */
function footAt(s: Setup, sgn: number): { ankle: V3; foot: V3 } {
  const flat = Math.atan2(4, 19) / DEG;
  const a = (flat + s.foot) * DEG;
  const dir = (deg: number): V3 => {
    const t = deg * DEG;
    return [sgn * Math.sin(t) * Math.cos(a), -Math.sin(a), Math.cos(t) * Math.cos(a)];
  };
  const straight = dir(8);
  // Toes in: ankles 2 cm wider (still about under the knees), so the big toes meet instead of overlapping.
  const x = (s.toes ?? 8) < 0 ? FOOT_X + 2 : FOOT_X;
  return { ankle: madd3([sgn * x + straight[0] * 19.5, TOE_Y, TOE_Z], straight, -19.5), foot: dir(s.toes ?? 8) };
}

function build(s: Setup): Figure {
  const f = figure({ pelvis: HIP, pitch: s.pitch ?? 2 })
    .spine({ flex: s.spine ?? [0, 0, 0] })
    .head({ flex: s.head ?? 0 });
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const { ankle, foot } = footAt(s, sgn);
    f.legTo(side, ankle, { foot, pole: [sgn * Math.sin(8 * DEG) * 0.5, 0.4, 1] });
  }
  const pad = padLine(f, s);
  const j0 = f.joints();
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    // Hands grip the ends of the pad (beside the thighs), so the pad stays visible from the side.
    const mid = madd3(pad[0], sub3(pad[1], pad[0]), 0.5);
    let w: V3 = [sgn * 25, mid[1] + 13, mid[2] - 2];
    const sh = j0[`shoulder${side}`];
    const d = sub3(w, sh);
    const dl = Math.hypot(...d);
    if (dl > 57) w = madd3(sh, d, 57 / dl);
    f.armTo(side, w, { pole: [sgn, -0.5, -0.3], hand: [0, -0.2, 1] });
  }
  // Upright handles on the pad ends: neutral grip, palms facing in.
  f.palm('both', 'in');
  return f;
}

/** Knee pad centre line on top of the right thigh (x = 0 across both thighs). */
function padLine(f: Figure, s: Setup): [V3, V3] {
  const [t0, t1] = s.pad ?? [0.1, 0.46];
  const k = f.j('kneeR');
  const h = f.j('hipR');
  const d = sub3(h, k);
  const up = norm3([0, d[2], -d[1]].map((v, i) => (i === 0 ? 0 : v)) as V3);
  const lift = up[1] > 0 ? up : ([0, -up[1], -up[2]] as V3);
  const a = madd3(madd3(k, d, t0), lift, 14);
  const b = madd3(madd3(k, d, t1), lift, 14);
  return [
    [0, a[1], a[2]],
    [0, b[1], b[2]],
  ];
}

function machine(f: Figure, s: Setup): Prop[] {
  const [a, b] = padLine(f, s);
  const c: V3 = [0, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  return [
    { type: 'box', at: [0, 0, 12], size: [64, 12, 30] },
    { type: 'pad', from: [0, 46, -70], to: [0, 46, -20], thickness: 8, width: 40 },
    { type: 'frame', from: [0, 42, -46], to: [0, 0, -46], width: 5 },
    { type: 'frame', from: [0, 0, -70], to: [0, 0, 50], width: 5 },
    { type: 'frame', from: [0, 0, 46], to: [0, 64, 46], width: 6 },
    { type: 'pad', from: a, to: b, thickness: 12, width: 46 },
    { type: 'frame', from: madd3(c, [0, 1, 0], 6), to: [0, 64, 46], width: 4 },
    // Handles on the pad ends.
    { type: 'frame', from: [-25, c[1] + 4, c[2] - 2], to: [-25, c[1] + 15, c[2] - 2], width: 3.5 },
    { type: 'frame', from: [25, c[1] + 4, c[2] - 2], to: [25, c[1] + 15, c[2] - 2], width: 3.5 },
    { type: 'plates', at: [-30, 66, 40], plates: 'medium' },
  ];
}

export const pose = (s: Setup, view: Pose['view'], note: string, marks?: Mark[]): Pose => {
  const f = build(s);
  return f.pose(view, { note, props: machine(f, s), marks });
};

const START: Setup = { foot: -16 };
const END: Setup = { foot: 30 };
const start = pose(START, 'side', 'Bottom: balls of the feet on the plate edge, heels lowered, knee pad across the lower thighs.');
const endF = build(END);
const end = endF.pose('side', { note: 'Top: up on the balls of the feet as high as possible, sitting tall.', props: machine(endF, END) });

/** "pad" label just above the knee pad. */
function padLabel(s: Setup): Mark[] {
  const [a, b] = padLine(build(s), s);
  return [{ type: 'label', at: [0, (a[1] + b[1]) / 2 + 22, (a[2] + b[2]) / 2], text: 'pad', anchor: 'middle' }];
}
const KNEE_WRONG: Setup = { foot: 8, pad: [-0.14, 0.2] };
const KNEE_RIGHT: Setup = { foot: 8 };
const kneeWrong = pose(KNEE_WRONG, 'side', 'Pad sitting on top of the kneecaps.', padLabel(KNEE_WRONG));
const kneeRight = pose(KNEE_RIGHT, 'side', 'Pad on the lower thighs, just above the knees.', padLabel(KNEE_RIGHT));

const rockWrong = pose({ foot: 22, pitch: -30, spine: [-6, -4, 0], head: 10 }, 'side', 'Torso leaning far back, heaving the pad up.');
const rockRight = pose({ foot: 22 }, 'side', 'Sitting tall, only the ankles move.');

// Seen from the front: from above the knees and the pad hide the feet.
const toeLabel = (text: string): Mark[] => [{ type: 'label', at: { mid: ['toeR', 'toeL'], dy: -12 }, text, anchor: 'middle' }];
// Each loops heels down -> top.
const varOutStart = pose({ ...START, toes: 38 }, 'front', 'Heels lowered, feet turned out about 35-40°.', toeLabel('toes out'));
const varInStart = pose({ ...START, toes: -28 }, 'front', 'Heels lowered, feet turned in about 30°.', toeLabel('toes in'));
const varOut = pose({ ...END, toes: 38 }, 'front', 'Top of the raise: feet turned out about 35-40°.', toeLabel('toes out'));
const varIn = pose({ ...END, toes: -28 }, 'front', 'Top of the raise: feet turned in about 30°.', toeLabel('toes in'));

/** The top of the seated raise (used by the standing calf raise's knees-bent variation). */
export const seatedEnd = (): Pose => end;

export default (): Record<string, Pose> => ({
  start,
  end,
  'pad-on-kneecaps-wrong': kneeWrong,
  'pad-on-kneecaps-right': kneeRight,
  'rocking-torso-wrong': rockWrong,
  'rocking-torso-right': rockRight,
  'var-toes-out-start': varOutStart,
  'var-toes-out-end': varOut,
  'var-toes-in-start': varInStart,
  'var-toes-in-end': varIn,
});
