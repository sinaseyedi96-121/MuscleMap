import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, madd3, norm3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Seated hip abduction machine. Seat top y = 50, hip joints 8 cm above it (y = 58, z = 0), back pad about 6° behind
 * vertical. Thighs about level, knees bent about 90°, feet on footrests that swing out with the legs. Pads on the
 * outside of the knees, each on a lever arm from a pivot under the front of the seat. Hands hold the handles at the
 * sides of the seat. Thighs together at the start (abduction 1°), opened about 35° each at the end.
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

/**
 * Pelvis slid forward on the seat with the upper back still resting on the pad (trunk angle solved): slumped (spine
 * rounded, the default) or, with a spine in extension, arching the lower back away from the pad.
 */
function slumped(s: Setup): Figure {
  const slide = s.slump ?? 0;
  const spine: [number, number, number] = s.spine ?? [16, 12, 4];
  const target = padGap(seated({ abd: s.abd }).j('neck'));
  const make = (p: number) => figure({ pelvis: [0, HIP[1] + (s.shift?.[0] ?? -3), slide], pitch: p }).spine({ flex: spine }).head({ flex: s.head ?? 0 });
  let lo = -80;
  let hi = 40;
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
    const padA = madd3(madd3(hip, sub3(knee, hip), 0.62), lat, 10.5);
    const padB = madd3(knee, lat, 10.5);
    props.push({ type: 'pad', from: padA, to: padB, thickness: 7, width: 18, widthAxis: [0, 1, 0] });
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

const START: Setup = { abd: 1 };
const END: Setup = { abd: 35 };
const start = pose(START, 'front', 'Start: seated tall, back on the pad, knees together against the outside pads, feet on the footrests.');
const end = pose(END, 'front', 'End: knees pushed out to the sides, each thigh about 35° out, torso still.');

const MID = 22;
const rockWrong = pose({ abd: MID, slump: 4, spine: [-30, -18, 2], head: 6, shift: [1, 0] }, 'side', 'Legs pushing out, the torso heaved back: lower back arched away from the pad, chest pushed up.', [
  { type: 'label', at: { joint: 'head', dy: 18 }, text: 'lower back arched off the pad', anchor: 'middle' },
]);
const rockRight = pose({ abd: MID }, 'side', 'Back supported against the pad, torso still; only the legs move.');

const slumpWrong = pose({ abd: MID, slump: 13, head: 8 }, 'side', 'Pelvis tucked under, lower back rounded, slumped in the seat.');
const slumpRight = pose({ abd: MID }, 'side', 'Sitting tall with a natural curve in the lower back.');

// ---- variations (each a looping rep in the three-quarter view, which shows both the torso angle and the thighs)
const LEAN: Setup = { abd: 1, pitch: 30, spine: [-2, 0, 0], head: -14 };
const varUprightStart = pose(START, 'three-quarter', 'Sitting upright, start: back on the pad, knees together.');
const varUpright = pose(END, 'three-quarter', 'Sitting upright, end: knees pushed out, back still on the pad.');
const varLeanStart = pose(LEAN, 'three-quarter', 'Leaning forward about 30° from the hips, start: knees together.');
const varLean = pose({ ...LEAN, abd: 35 }, 'three-quarter', 'Leaning forward about 30° from the hips, thighs open.');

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
