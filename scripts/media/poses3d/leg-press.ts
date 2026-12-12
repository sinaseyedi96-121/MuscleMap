import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add3, cross3, figure, madd3, mul3, norm3, rotate3, type Figure, type V3 } from '../fk3d';

/*
 * 45° leg press. The lifter reclines on a backrest 35° above horizontal (whole-body pitch −55), hips in the seat
 * (hip joints 45 cm up, z = 0), hands on handles beside the hips. The footplate slides on a rail at 45° (direction D,
 * up and away); the ankles ride on the line RAIL0 + s·D (+ an offset along the plate for feet high / low), 7 cm off
 * the plate. Each pose sets the sled travel s from a knee bend of the standard foot position. Feet about
 * shoulder-width, toes out ~12°. Plate-loaded sled with plates on horns either side.
 */
const DEG = Math.PI / 180;
const S = Math.SQRT1_2;
const D: V3 = [0, S, S]; // sled travel, away from the lifter
const P: V3 = [0, S, -S]; // along the footplate, toward the toes (up and back)
const RAIL0: V3 = [0, 45, 20];
const HIP: V3 = [0, 45, 0];
const PITCH = -55;
const ANKLE_X = 15;
const TOE_OUT = 12;

interface Setup {
  /** Knee bend (degrees) of the standard foot position that sets the sled travel. */
  bend: number;
  /** Feet moved along the plate (cm, + = higher). */
  feet?: number;
  stance?: number;
  toeOut?: number;
  knees?: 'in' | 'locked';
  /** Hips rolled up off the seat: extra lumbar flexion (degrees). */
  curl?: number;
  /** Hand-set sled travel (overrides bend). */
  travel?: number;
}

/** Sled travel s for a knee bend (hip–ankle distance), feet in the standard spot. */
function travelFor(bend: number, stance = ANKLE_X, feet = 0): number {
  const dist = Math.sqrt(44 * 44 + 43 * 43 - 2 * 44 * 43 * Math.cos((180 - bend) * DEG));
  const dx = stance - 9;
  const d = Math.sqrt(dist * dist - dx * dx);
  const r0 = madd3(RAIL0, P, feet);
  const w: [number, number] = [r0[1] - HIP[1], r0[2] - HIP[2]];
  const b = w[0] * D[1] + w[1] * D[2];
  return -b + Math.sqrt(b * b - (w[0] * w[0] + w[1] * w[1] - d * d));
}

const travelOf = (s: Setup): number => s.travel ?? travelFor(s.bend, s.stance ?? ANKLE_X, s.feet ?? 0);

function lifter(curl = 0): Figure {
  if (!curl) return figure({ pelvis: HIP, pitch: PITCH }).head({ flex: 22 });
  // Hips rolled up: the pelvis comes about 9 cm off the seat (along the backrest's normal) and tilts back by `curl`;
  // the lower back rounds (flexion in the mid and upper segments) so the upper back stays on the backrest.
  const n = figure({ pelvis: HIP, pitch: PITCH }).frame('pelvis').z;
  return figure({ pelvis: madd3(HIP, n, 9), pitch: PITCH - curl })
    .spine({ flex: [0, curl * 0.6, curl * 0.6] })
    .head({ flex: 16 });
}

function build(s: Setup): Figure {
  const f = lifter(s.curl ?? 0);
  const stance = s.stance ?? ANKLE_X;
  const toeOut = s.toeOut ?? TOE_OUT;
  const t = travelOf(s);
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const ankle = add3(madd3(madd3(RAIL0, D, t), P, s.feet ?? 0), [sgn * stance, 0, 0]);
    // Sole flat on the plate, toes up the plate and turned out.
    const foot = norm3(rotate3(norm3(add3(mul3(P, 19), mul3(D, 4.5))), D, sgn * toeOut * DEG));
    let pole: V3 = [sgn * 0.25, 1, 0.1];
    if (s.knees === 'in') pole = [-sgn * 0.05, 1, 0.1];
    if (s.knees === 'locked') pole = [0, -1, -0.3]; // knee pushed slightly the wrong way
    f.legTo(side, ankle, { foot, pole });
  }
  // Hands on the handles beside the seat.
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    f.armTo(side, [sgn * 27, 40, 4], { pole: [sgn, 0, -0.4], hand: [0, -0.2, 1] });
  }
  // Upright handles beside the seat: neutral grip, palms facing in.
  f.palm('both', 'in');
  return f;
}

/** Machine: seat, backrest, footplate on its rail (follows the sled travel), handles, plates. */
function machine(s: Setup): Prop[] {
  const base = lifter(0);
  const pf = base.frame('pelvis');
  const back = mul3(pf.z, -1);
  const up = pf.y;
  const padLine = (t: number): V3 => madd3(madd3(HIP, up, t), back, 17);
  const t = travelOf(s);
  const plateC = madd3(madd3(RAIL0, D, t - 7), P, 8);
  const side = norm3(cross3(D, P));
  // Lower edge of the footplate, on the rail line.
  const low = madd3(plateC, P, -22);
  return [
    { type: 'pad', from: [0, 30, -14], to: [0, 30, 18], thickness: 8, width: 42 },
    { type: 'pad', from: padLine(-4), to: padLine(68), thickness: 8, width: 44 },
    { type: 'frame', from: [0, 26, 0], to: [0, 0, 0], width: 5 },
    { type: 'frame', from: padLine(20), to: [0, 0, -40], width: 5 },
    { type: 'frame', from: [0, 0, -45], to: [0, 0, 150], width: 5 },
    // Rails (fixed) from the floor up past the plate, right under the footplate's lower edge, each with a carriage
    // (a short sleeve) that the footplate rides on.
    { type: 'frame', from: [-38, 4, -2], to: [-38, 122, 116], width: 4 },
    { type: 'frame', from: [38, 4, -2], to: [38, 122, 116], width: 4 },
    { type: 'frame', from: madd3(madd3(low, D, -14), side, -38), to: madd3(madd3(low, D, 10), side, -38), width: 7 },
    { type: 'frame', from: madd3(madd3(low, D, -14), side, 38), to: madd3(madd3(low, D, 10), side, 38), width: 7 },
    // Rail feet.
    { type: 'frame', from: [-38, 0, -6], to: [-38, 6, -2], width: 4 },
    { type: 'frame', from: [38, 0, -6], to: [38, 6, -2], width: 4 },
    // Footplate (moves with the sled).
    { type: 'pad', from: madd3(plateC, P, -24), to: madd3(plateC, P, 30), thickness: 4, width: 82, widthAxis: side },
    { type: 'plates', at: madd3(madd3(plateC, D, 8), side, -50), axis: side, plates: 'medium' },
    { type: 'plates', at: madd3(madd3(plateC, D, 8), side, 50), axis: side, plates: 'medium' },
    // Handles.
    { type: 'frame', from: [-27, 30, 4], to: [-27, 44, 4], width: 3.5 },
    { type: 'frame', from: [27, 30, 4], to: [27, 44, 4], width: 3.5 },
  ];
}

const pose = (s: Setup, view: Pose['view'], note: string, x: { marks?: Mark[]; camera?: { yaw: number; pitch: number } } = {}): Pose =>
  build(s).pose(view, { note, props: machine(s), marks: x.marks, camera: x.camera });

const TOP: Setup = { bend: 12 };
const BOTTOM: Setup = { bend: 95 };
const start = pose(TOP, 'side', 'Top: legs almost straight with soft knees, back and hips flat on the pads, hands on the handles.');
const end = pose(BOTTOM, 'side', 'Bottom: knees bent about 95°, hips and lower back still on the pad.');

const curlWrong = pose({ bend: 118, curl: 24 }, 'side', 'Bottom: knees near the chest, hips rolled up off the pad, lower back rounded.', {
  marks: [{ type: 'label', at: [0, 12, 34], text: 'hips off the seat', anchor: 'middle' }],
});
const curlRight = pose(BOTTOM, 'side', 'Bottom: lowered only as far as the hips and lower back stay on the pad.', {
  marks: [{ type: 'label', at: [0, 12, 34], text: 'hips on the seat', anchor: 'middle' }],
});

const lockWrong = pose({ bend: 3, knees: 'locked' }, 'side', 'Top: knees snapped fully straight, bent slightly backward.', {
  marks: [{ type: 'angle', at: 'kneeR', a: 'hipR', b: 'ankleR', label: 'locked' }],
});
const lockRight = pose({ bend: 20 }, 'side', 'Top: legs almost straight, knees soft.', {
  marks: [{ type: 'angle', at: 'kneeR', a: 'hipR', b: 'ankleR', label: 'soft' }],
});

const MID: Setup = { bend: 70 };
/** From above and behind the head, looking down the legs to the footplate (the plate hides the knees from the front). */
const TOP_BACK = { yaw: 180, pitch: 55 };
const caveWrong = pose({ ...MID, knees: 'in' }, 'back', 'Seen from behind the head, down the legs: knees collapsing toward each other.', {
  camera: TOP_BACK,
  marks: [
    { type: 'arrow', from: { joint: 'kneeR', dx: -22 }, to: { joint: 'kneeR', dx: -7 } },
    { type: 'arrow', from: { joint: 'kneeL', dx: 22 }, to: { joint: 'kneeL', dx: 7 } },
  ],
});
const caveRight = pose(MID, 'back', 'Seen from behind the head, down the legs: knees in line with the toes.', { camera: TOP_BACK });

// ---- variations: feet moved on the plate; the bottom is where the knees reach their usual bend for that foot spot.
// Each variation loops top -> bottom.
const varHighStart = pose({ bend: 12, feet: 13 }, 'side', 'Feet high on the plate, top: legs almost straight.');
const varHigh = pose({ bend: 80, feet: 13 }, 'side', 'Feet high on the plate, bottom: knees bent less (about 100°), hips bent more.');
const varLowStart = pose({ bend: 12, feet: -12 }, 'side', 'Feet low on the plate, top: legs almost straight.');
const varLow = pose({ bend: 108, feet: -12 }, 'side', 'Feet low on the plate, bottom: knees bent more and far forward over the toes, heels still down.');
const NARROW = { stance: 9, toeOut: 6 };
const varNarrowStart = pose({ bend: 12, ...NARROW }, 'back', 'Feet narrow (hip-width), top, seen down the legs: legs almost straight.', { camera: TOP_BACK });
const varNarrow = pose({ bend: 95, ...NARROW }, 'back', 'Feet narrow (hip-width), bottom: knees straight ahead over the toes.', { camera: TOP_BACK });
const varWideStart = pose({ bend: 12, stance: 27, toeOut: 30 }, 'back', 'Feet wide, top, seen down the legs: feet wider than the shoulders, toes out.', { camera: TOP_BACK });
const varWide = pose({ bend: 95, stance: 27, toeOut: 30 }, 'back', 'Feet wide, bottom: feet wider than the shoulders, toes out about 30°, knees over the toes.', { camera: TOP_BACK });

export default (): Record<string, Pose> => ({
  start,
  end,
  'hips-curling-wrong': curlWrong,
  'hips-curling-right': curlRight,
  'locking-knees-wrong': lockWrong,
  'locking-knees-right': lockRight,
  'knees-caving-wrong': caveWrong,
  'knees-caving-right': caveRight,
  'var-feet-high-start': varHighStart,
  'var-feet-high-end': varHigh,
  'var-feet-low-start': varLowStart,
  'var-feet-low-end': varLow,
  'var-narrow-stance-start': varNarrowStart,
  'var-narrow-stance-end': varNarrow,
  'var-wide-stance-start': varWideStart,
  'var-wide-stance-end': varWide,
});
