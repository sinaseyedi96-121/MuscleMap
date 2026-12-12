import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, madd3, mul3, norm3, rotate3, type Figure, type V3 } from '../fk3d';

/*
 * Hack squat machine. The sled runs on rails at 45°: the lifter's back lies on the back pad (torso leaning back 45°,
 * whole-body pitch −45) with the shoulders under two shoulder pads and the hands on the handles beside them. The feet
 * stand on a fixed footplate tilted 15° toes-up, shoulder-width, toes out ~15°. The hips travel along the line
 * TOP + t·DOWN (down the rail); `t` sets the depth. Back pad, shoulder pads and handles move with the sled.
 */
const DEG = Math.PI / 180;
const S = Math.SQRT1_2;
const DOWN: V3 = [0, -S, S]; // down the rail, toward the footplate
const UP: V3 = [0, S, -S];
const TOP_HIP: V3 = [0, 80, -50];
const PITCH = -45;
const ANKLE_X = 15;
const TOE_OUT = 15;
const PLATE_TILT = 15;

interface Setup {
  /** Travel down the rail (cm). */
  t: number;
  /** Feet moved forward on the plate (cm). */
  feet?: number;
  stance?: number;
  toeOut?: number;
  knees?: 'in';
  /** Hips rolled off the pad: extra lumbar flexion (degrees). */
  curl?: number;
}

function lifter(t: number, curl = 0): Figure {
  const at = madd3(TOP_HIP, DOWN, t);
  if (!curl) return figure({ pelvis: at, pitch: PITCH }).head({ flex: 8 }).shoulder('both', { elevate: -4 });
  // Hips rolled off the pad: the pelvis comes about 9 cm off the back pad (along its normal) and tilts back by
  // `curl`; the lower back rounds (mid and upper segments flex) so the upper back stays under the shoulder pads.
  const n = figure({ pelvis: at, pitch: PITCH }).frame('pelvis').z;
  return figure({ pelvis: madd3(at, n, 9), pitch: PITCH - curl })
    .spine({ flex: [0, curl * 0.6, curl * 0.6] })
    .head({ flex: 8 })
    .shoulder('both', { elevate: -4 });
}

function ankleOf(s: Setup, sgn: number): V3 {
  const f = s.feet ?? 0;
  return [sgn * (s.stance ?? ANKLE_X), 11 + f * Math.sin(PLATE_TILT * DEG), f * Math.cos(PLATE_TILT * DEG)];
}

function build(s: Setup): Figure {
  const f = lifter(s.t, s.curl ?? 0);
  const toeOut = s.toeOut ?? TOE_OUT;
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    // Sole on the tilted plate: the flat-foot direction (12° toes-down from the ankle) turned up by the tilt.
    const a = (PLATE_TILT - 12) * DEG;
    const foot = rotate3([0, Math.sin(a), Math.cos(a)], [0, 1, 0], sgn * toeOut * DEG);
    const toe: V3 = [sgn * Math.sin(toeOut * DEG), 0.2, Math.cos(toeOut * DEG)];
    f.legTo(side, ankleOf(s, sgn), { foot, pole: s.knees === 'in' ? [-sgn * 0.07, 0.3, 1] : toe });
  }
  // Hands on the handles just outside and in front of the shoulder pads.
  const base = lifter(s.t);
  const c = base.frame('chest');
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const sh = base.j(`shoulder${side}`);
    f.armTo(side, add3(madd3(madd3(sh, c.z, 22), c.y, -4), [sgn * 8, 0, 0]), { pole: [sgn, -0.6, -0.3], hand: c.y });
  }
  // Upright handles: neutral grip, palms facing in.
  f.palm('both', 'in');
  return f;
}

function machine(s: Setup): Prop[] {
  const base = lifter(s.t);
  const pf = base.frame('pelvis');
  const back = mul3(pf.z, -1);
  const pel = base.j('pelvis');
  const padAt = (d: number): V3 => madd3(madd3(pel, UP, d), back, 17);
  const c = base.frame('chest');
  const props: Prop[] = [
    // Back pad (moves with the sled).
    { type: 'pad', from: padAt(-12), to: padAt(62), thickness: 8, width: 40 },
  ];
  for (const sgn of [-1, 1]) {
    const sh = base.j(sgn < 0 ? 'shoulderR' : 'shoulderL');
    // Shoulder pads over the shoulders, running front to back.
    const top = madd3(sh, c.y, 8);
    props.push({ type: 'roller', at: madd3(top, c.z, 4), axis: c.z, r: 5, length: 22 });
    props.push({ type: 'frame', from: add3(madd3(madd3(sh, c.z, 22), c.y, -10), [sgn * 8, 0, 0]), to: add3(madd3(madd3(sh, c.z, 22), c.y, 4), [sgn * 8, 0, 0]), width: 3.5 });
  }
  // Fixed rails behind the sled, the footplate and the base.
  const railTop = madd3(madd3(TOP_HIP, UP, 75), mul3(back, 1), 26);
  const railBot = madd3(madd3(TOP_HIP, DOWN, 70), mul3(back, 1), 26);
  for (const x of [-30, 30]) props.push({ type: 'frame', from: add3(railBot, [x, 0, 0]), to: add3(railTop, [x, 0, 0]), width: 4.5 });
  const tilt: V3 = [0, Math.sin(PLATE_TILT * DEG), Math.cos(PLATE_TILT * DEG)];
  props.push({ type: 'pad', from: madd3([0, 5, 0], tilt, -16), to: madd3([0, 5, 0], tilt, 30), thickness: 4, width: 76 });
  props.push({ type: 'frame', from: [0, 2, -95], to: [0, 2, 30], width: 5 });
  void norm3;
  return props;
}

const pose = (s: Setup, view: Pose['view'], note: string, marks?: Mark[]): Pose => build(s).pose(view, { note, props: machine(s), marks });

const TOP: Setup = { t: 0 };
const BOTTOM: Setup = { t: 39 };
const start = pose(TOP, 'side', 'Top: back flat on the pad, shoulders under the pads, legs almost straight, feet shoulder-width on the plate.');
const end = pose(BOTTOM, 'side', 'Bottom: thighs at least parallel to the footplate, knees forward over the toes, back and hips on the pad.');

const curlWrong = pose({ t: 42, curl: 24 }, 'side', 'Bottom, very deep: hips rolled forward off the back pad, lower back rounded.');
const curlRight = pose(BOTTOM, 'side', 'Bottom: hips and lower back flat on the pad.');

const MID: Setup = { t: 22 };
const caveWrong = pose({ ...MID, knees: 'in' }, 'front', 'Mid-rep: both knees collapsed inward, well inside the feet.', [
  { type: 'arrow', from: { joint: 'kneeR', dx: -22 }, to: { joint: 'kneeR', dx: -7 } },
  { type: 'arrow', from: { joint: 'kneeL', dx: 22 }, to: { joint: 'kneeL', dx: 7 } },
]);
const caveRight = pose(MID, 'front', 'Mid-rep: knees tracking over the toes.');

// ---- variations (each a looping rep: top -> bottom)
const varLowStart = pose({ t: 0, feet: -8 }, 'side', 'Feet low on the plate, top: feet near the bottom edge of the plate.');
const varLow = pose({ t: 39, feet: -8 }, 'side', 'Feet low on the plate, bottom: knees travel far forward past the toes, torso stays on the pad.');
const varHighStart = pose({ t: 8, feet: 14 }, 'side', 'Feet high on the plate, top: legs almost straight.');
const varHigh = pose({ t: 39, feet: 14 }, 'side', 'Feet high on the plate, bottom: knees bent less, hips bent more.');
const NARROW = { stance: 10, toeOut: 8 };
const varNarrowStart = pose({ t: 0, ...NARROW }, 'front', 'Feet narrow (hip-width), top: legs almost straight.');
const varNarrow = pose({ t: 39, ...NARROW }, 'front', 'Feet narrow (hip-width), bottom: knees straight ahead over the toes.');
const varWideStart = pose({ t: 0, stance: 26, toeOut: 30 }, 'front', 'Feet wide, top: feet wider than the shoulders, toes out.');
const varWide = pose({ t: 37, stance: 26, toeOut: 30 }, 'front', 'Feet wide, bottom: feet wider than the shoulders, toes out about 30°, knees out over the toes.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'hips-curling-wrong': curlWrong,
  'hips-curling-right': curlRight,
  'knees-caving-wrong': caveWrong,
  'knees-caving-right': caveRight,
  'var-feet-low-start': varLowStart,
  'var-feet-low-end': varLow,
  'var-feet-high-start': varHighStart,
  'var-feet-high-end': varHigh,
  'var-narrow-stance-start': varNarrowStart,
  'var-narrow-stance-end': varNarrow,
  'var-wide-stance-start': varWideStart,
  'var-wide-stance-end': varWide,
});
