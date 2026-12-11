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
}

function seated(s: Setup): Figure {
  const pitch = -RECLINE + (s.pitch ?? 0);
  const sh = s.shift ?? [0, 0];
  const f = figure({ pelvis: [0, HIP[1] + sh[0], sh[1]], pitch })
    .spine({ flex: s.spine ?? [0, 0, 0] })
    .head({ flex: s.head ?? 0 });
  // Thighs about level on the seat whatever the pelvis does.
  const slope = (Math.asin(sh[0] / 44) * 180) / Math.PI;
  f.leg('both', { flex: 90 + pitch + slope, abd: s.abd, knee: 90 + slope, ankle: 0, toeOut: 4 });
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

const START: Setup = { abd: 1 };
const END: Setup = { abd: 35 };
const start = pose(START, 'front', 'Start: seated tall, back on the pad, knees together against the outside pads, feet on the footrests.');
const end = pose(END, 'front', 'End: knees pushed out to the sides, each thigh about 35° out, torso still.');

const MID = 22;
const rockWrong = pose({ abd: MID, pitch: 10, spine: [-24, -14, 0], head: 12, shift: [2, 12] }, 'side', 'Torso thrown back with a big lower-back arch while the legs push out.');
const rockRight = pose({ abd: MID }, 'side', 'Back supported against the pad, torso still; only the legs move.');

const slumpWrong = pose({ abd: MID, pitch: -34, spine: [22, 16, 10], head: 14, shift: [-3, 8] }, 'side', 'Pelvis tucked under, lower back rounded, slumped in the seat.');
const slumpRight = pose({ abd: MID }, 'side', 'Sitting tall with a natural curve in the lower back.');

const varLean = pose({ abd: 35, pitch: 30, spine: [-2, 0, 0], head: -14 }, 'three-quarter', 'Leaning forward about 30° from the hips, thighs open.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'rocking-wrong': rockWrong,
  'rocking-right': rockRight,
  'slumped-wrong': slumpWrong,
  'slumped-right': slumpRight,
  'var-lean-forward': varLean,
});
