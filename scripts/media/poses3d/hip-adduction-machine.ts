import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, madd3, norm3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Seated hip adduction machine. Seat top y = 50, hip joints 8 cm above it (y = 58, z = 0), back pad about 6° behind
 * vertical. Thighs about level, knees bent about 90°, feet on footrests that swing with the legs. Pads on the inside
 * of the knees, each on a lever arm from a pivot under the front of the seat. Hands hold the handles at the sides of
 * the seat. Thighs opened about 32° each at the start, squeezed until the pads nearly meet at the end.
 */
const HIP: V3 = [0, 58, 0];
const RECLINE = 6;

interface Setup {
  abd: number;
  /** Torso: extra pelvis pitch, spine flexion, and whether the base of the neck stays on the pad. */
  pitch?: number;
  spine?: [number, number, number];
  head?: number;
  /** Pelvis shifted on the seat (cm, [y, z]). */
  shift?: [number, number];
  /** Slumped: pelvis slid forward this far (cm) and tucked under; the trunk angle is solved so the upper back rests on the pad. */
  slump?: number;
}

/** Distance of a point in front of the back pad's surface. */
function padGap(p: V3): number {
  const r = (RECLINE * Math.PI) / 180;
  return (p[1] - 50) * Math.sin(r) + (p[2] + 18) * Math.cos(r) - 4;
}

function seated(s: Setup): Figure {
  if (s.slump) return slumped(s);
  const pitch = -RECLINE + (s.pitch ?? 0);
  const sh = s.shift ?? [0, 0];
  const f = figure({ pelvis: [0, HIP[1] + sh[0], sh[1]], pitch })
    .spine({ flex: s.spine ?? [0, 0, 0] })
    .head({ flex: s.head ?? 0 });
  // Thighs about level on the seat whatever the pelvis does.
  const slope = (Math.asin(sh[0] / 44) * 180) / Math.PI;
  f.leg('both', { flex: 90 + pitch + slope, abd: s.abd, knee: 90 + slope, ankle: 0, toeOut: 4 });
  if (s.shift || s.pitch) feetOnRests(f, s.abd);
  return hands(f);
}

/** Feet stay on the footrests (where they are with the torso still); the knees follow the moved hips. */
function feetOnRests(f: Figure, abd: number): void {
  const ref = seated({ abd });
  for (const side of ['R', 'L'] as const) {
    const ankle = ref.j(`ankle${side}`);
    const hip = ref.j(`hip${side}`);
    const pole = sub3(ref.j(`knee${side}`), madd3(hip, sub3(ankle, hip), 0.5));
    f.legTo(side, ankle, { pole, foot: sub3(ref.j(`toe${side}`), ankle) });
  }
}

/** Slumped: pelvis slid forward and tucked under, lower back rounded away from the pad, upper back resting on it. */
function slumped(s: Setup): Figure {
  const slide = s.slump ?? 0;
  const spine: [number, number, number] = s.spine ?? [16, 12, 4];
  const target = padGap(seated({ abd: s.abd }).j('neck'));
  const make = (p: number) => figure({ pelvis: [0, HIP[1] - 3, slide], pitch: p }).spine({ flex: spine }).head({ flex: s.head ?? 0 });
  let lo = -80;
  let hi = 0;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (padGap(make(m).j('neck')) > target) hi = m;
    else lo = m;
  }
  const f = make((lo + hi) / 2);
  feetOnRests(f, s.abd);
  return hands(f);
}

function hands(f: Figure): Figure {
  const j0 = f.joints();
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const shj = j0[`shoulder${side}`];
    let w: V3 = [sgn * 27, 70, -2];
    const d = sub3(w, shj);
    const dl = Math.hypot(...d);
    if (dl > 57) w = madd3(shj, d, 57 / dl);
    f.armTo(side, w, { pole: [sgn, -0.4, -0.6], hand: [0, -0.2, 1] });
  }
  // Upright handles beside the seat: neutral grip, palms facing in.
  f.palm('both', 'in');
  return f;
}

function machine(f: Figure): Prop[] {
  const j = f.joints();
  const props: Prop[] = [
    { type: 'pad', from: [0, 46, -22], to: [0, 46, 30], thickness: 8, width: 46 },
    { type: 'pad', from: [0, 50, -18], to: [0, 112, -18 - 62 * Math.tan((RECLINE * Math.PI) / 180)], thickness: 8, width: 42 },
    { type: 'frame', from: [0, 42, 0], to: [0, 0, 0], width: 6 },
    { type: 'frame', from: [0, 0, -45], to: [0, 0, 60], width: 5 },
    { type: 'stack', at: [0, 0, -50], h: 80 },
    { type: 'frame', from: [-27, 56, -2], to: [-27, 72, -2], width: 3.5 },
    { type: 'frame', from: [27, 56, -2], to: [27, 72, -2], width: 3.5 },
  ];
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const hip = j[`hip${side}`];
    const knee = j[`knee${side}`];
    const ankle = j[`ankle${side}`];
    const toe = j[`toe${side}`];
    const thigh = norm3(sub3(knee, hip));
    const out = norm3([thigh[2] * -sgn * -1, 0, -thigh[0] * -sgn * -1].map((v, i) => (i === 1 ? 0 : v)) as V3);
    // Outward direction: horizontal, perpendicular to the thigh, away from the midline.
    const lat: V3 = out[0] * sgn > 0 ? out : [-out[0], 0, -out[2]];
    // Pads on the inside of the knees.
    const padA = madd3(madd3(hip, sub3(knee, hip), 0.62), lat, -9.5);
    const padB = madd3(knee, lat, -9.5);
    props.push({ type: 'pad', from: padA, to: padB, thickness: 5, width: 18, widthAxis: [0, 1, 0] });
    // Lever arm from a pivot under the front of the seat to the pad.
    const pivot: V3 = [sgn * 6, 40, 34];
    props.push({ type: 'frame', from: pivot, to: add3(madd3(padB, [0, 1, 0], -8), [0, 0, 0]), width: 3.5 });
    // Footrest under the foot.
    props.push({ type: 'pad', from: madd3(ankle, [0, 1, 0], -9), to: madd3(toe, [0, 1, 0], -5), thickness: 3, width: 12 });
  }
  return props;
}

const pose = (s: Setup, view: Pose['view'], note: string, marks?: Mark[]): Pose => {
  const f = seated(s);
  return f.pose(view, { note, props: machine(f), marks });
};
void norm3;

const START: Setup = { abd: 32 };
const END: Setup = { abd: 4 };
const start = pose(START, 'front', 'Start: seated upright, back on the pad, thighs opened about 32° each, inner knees against the pads.');
const end = pose(END, 'front', 'End: thighs squeezed together until the pads nearly meet; torso unchanged.');

const MID = 18;
const rockWrong = pose({ abd: MID, pitch: 26, spine: [4, 4, 2], head: -10, shift: [0, 2] }, 'side', 'Mid-rep: torso thrown forward about 25° off the back pad.');
const rockRight = pose({ abd: MID }, 'side', 'Back against the pad, sitting upright.');

const slumpWrong = pose({ abd: MID, slump: 13, head: 8 }, 'side', 'Hips slid forward on the seat, lower back rounded, torso slouched.');
const slumpRight = pose({ abd: MID }, 'side', 'Hips back in the seat, sitting tall.');

// ---- variations (each a looping rep in the three-quarter view, which shows both the torso angle and the thighs)
const LEAN: Setup = { abd: 32, pitch: 30, spine: [-2, 0, 0], head: -14 };
const varUprightStart = pose(START, 'three-quarter', 'Sitting upright, start: back on the pad, thighs open.');
const varUpright = pose(END, 'three-quarter', 'Sitting upright, end: thighs squeezed together, back still on the pad.');
const varLeanStart = pose(LEAN, 'three-quarter', 'Leaning forward about 30° from the hips, start: thighs open.');
const varLean = pose({ ...LEAN, abd: 4 }, 'three-quarter', 'Leaning forward about 30° from the hips, hands on the handles, thighs together.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'rocking-wrong': rockWrong,
  'rocking-right': rockRight,
  'slumped-wrong': slumpWrong,
  'slumped-right': slumpRight,
  'var-upright-start': varUprightStart,
  'var-upright-end': varUpright,
  'var-lean-forward-start': varLeanStart,
  'var-lean-forward-end': varLean,
});
