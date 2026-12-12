import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, madd3, norm3, sub3, dot3, type Figure, type V3 } from '../fk3d';

/*
 * Lying leg curl. Prone on the bench (pad top y = 62), head toward +z, hip joints 13 cm above the pad (y = 75, z = 0).
 * The knees sit just past the end of the pad, level with the machine's pivot (hub at z = −44 on the lifter's right);
 * the lever arm runs to a roller on the back of the lower legs just above the heels. Hands hold the handles at the
 * front of the bench. The seated variation uses a seated leg-curl machine: hips bent about 90°, thigh pad on top of
 * the thighs, knee joints at the pivot, the roller behind the lower legs.
 */
const PAD_TOP = 62;
const HIP: V3 = [0, 75, 0];
const PIVOT: V3 = [-32, 70, -44];
const HANDLE_Z = 74;

/** Thigh flexion (FK, degrees) that points the thigh from the hip at `knee`. */
function thighFlex(f: Figure, knee: V3): number {
  const pf = f.frame('pelvis');
  const d = norm3(sub3(knee, f.j('hipR')));
  const down: V3 = [-pf.y[0], -pf.y[1], -pf.y[2]];
  return (Math.atan2(dot3(d, pf.z), dot3(d, down)) * 180) / Math.PI;
}

/** Point on the right lower leg, `t` of the way knee→ankle, pushed `off` cm toward the calf side. */
function calfPoint(f: Figure, t: number, off: number): V3 {
  const k = f.j('kneeR');
  const a = f.j('ankleR');
  const d = norm3(sub3(a, k));
  const calf: V3 = [0, -d[2], d[1]]; // the shank turned 90° toward the back of the leg (side plane)
  return madd3(madd3(k, sub3(a, k), t), calf, off);
}

interface Lying {
  knee: number;
  /** Knees shifted toward the head (cm): away from the pivot. */
  forward?: number;
  /** Hips raised off the pad (fault). */
  hipsUp?: boolean;
  /** Ankle: + toes pointed, − toes pulled toward the shins. */
  ankle?: number;
}

function lying(s: Lying): Figure {
  const fw = s.forward ?? 0;
  const pitch = s.hipsUp ? 133 : 90;
  const f = figure({ pelvis: add3(HIP, [0, 0, fw]), pitch })
    .spine({ flex: s.hipsUp ? [-20, -14, -6] : [2, 0, -4] })
    .head({ flex: s.hipsUp ? -2 : 6 });
  if (s.hipsUp) {
    // The chest stays on the pad: put the base of the neck where it lies without the fault.
    const base = lying({ knee: s.knee });
    f.at('neck', base.j('neck'));
  }
  const kneeAt: V3 = [-9, PIVOT[1], PIVOT[2] + fw];
  f.leg('both', { flex: thighFlex(f, kneeAt), knee: s.knee, ankle: s.ankle ?? 10, toeOut: 4 });
  const j0 = f.joints();
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const sh = j0[`shoulder${side}`];
    let w: V3 = [sgn * 24, 56, HANDLE_Z];
    const d = sub3(w, sh);
    const dl = Math.hypot(...d);
    if (dl > 57) w = madd3(sh, d, 57 / dl);
    f.armTo(side, w, { pole: [sgn * 0.6, -0.6, -0.3], hand: [0, -1, 0.2] });
  }
  // Upright handles at the front of the bench: neutral grip, palms facing in.
  f.palm('both', 'in');
  return f;
}

function lyingMachine(f: Figure): Prop[] {
  const r = calfPoint(f, 0.86, 12.5);
  const rc: V3 = [0, r[1], r[2]];
  return [
    { type: 'pad', from: [0, PAD_TOP - 4, -36], to: [0, PAD_TOP - 4, 70], thickness: 8, width: 36 },
    { type: 'frame', from: [0, PAD_TOP - 8, -24], to: [0, 0, -24], width: 5 },
    { type: 'frame', from: [0, PAD_TOP - 8, 60], to: [0, 0, 60], width: 5 },
    { type: 'frame', from: [0, 0, -70], to: [0, 0, 80], width: 5 },
    { type: 'frame', from: [-32, 0, -50], to: PIVOT, width: 5 },
    { type: 'frame', from: add3(PIVOT, [-4, 0, 0]), to: add3(PIVOT, [5, 0, 0]), width: 8 },
    { type: 'frame', from: PIVOT, to: [-32, rc[1], rc[2]], width: 4 },
    { type: 'frame', from: [-32, rc[1], rc[2]], to: [-22, rc[1], rc[2]], width: 3 },
    { type: 'roller', at: rc, r: 6, length: 44 },
    { type: 'frame', from: [-24, 46, HANDLE_Z], to: [-24, 58, HANDLE_Z], width: 3.5 },
    { type: 'frame', from: [24, 46, HANDLE_Z], to: [24, 58, HANDLE_Z], width: 3.5 },
    { type: 'frame', from: [-24, 46, HANDLE_Z], to: [24, 46, HANDLE_Z], width: 3 },
  ];
}

const lyingPose = (s: Lying, note: string, marks?: Mark[]): Pose => {
  const f = lying(s);
  return f.pose('side', { note, props: lyingMachine(f), marks });
};

const PIVOT_MARK: Mark[] = [{ type: 'label', at: add3(PIVOT, [0, -16, 0]), text: 'pivot', anchor: 'middle' }];
const start = lyingPose({ knee: 6 }, 'Start: lying face down, legs almost straight, knees just off the pad and level with the pivot, roller above the heels.');
const end = lyingPose({ knee: 118 }, 'Top: knees curled to about 120°, hips pressed into the pad.');

const hipsWrong = lyingPose({ knee: 118, hipsUp: true }, 'Top: hips raised off the bench, lower back arched.');
const hipsRight = lyingPose({ knee: 118 }, 'Top: hips pressed into the pad.');

const offWrong = lyingPose({ knee: 60, forward: 13 }, 'Knee joint well away from the machine’s pivot.', PIVOT_MARK);
const offRight = lyingPose({ knee: 60 }, 'Knee joint level with the pivot, pad just above the heels.', PIVOT_MARK);

// ---- seated leg curl: hips bent about 90°, thigh pad on the thighs, knees bent about 100° at the end.
const SEAT_HIP: V3 = [0, 58, 0];
const SEAT_PIVOT: V3 = [-32, 58, 44];
function seatedFig(knee: number): Figure {
  const f = figure({ pelvis: SEAT_HIP, pitch: -8 })
    .spine({ flex: [0, 0, 0] })
    .head({ flex: 0 })
    .leg('both', { flex: 82, knee, ankle: 0, toeOut: 4 });
  const j0 = f.joints();
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const sh = j0[`shoulder${side}`];
    f.armTo(side, [sgn * 22, sh[1] - 40, 36], { pole: [sgn, -0.3, -0.5], hand: [0, -0.2, 1] });
  }
  // Handles beside the thigh pad: neutral grip, palms facing in.
  f.palm('both', 'in');
  return f;
}
const back: V3 = [0, Math.sin(-8 * (Math.PI / 180)), -Math.cos(-8 * (Math.PI / 180))];
const pb = madd3(SEAT_HIP, back, 16);
function seatedPose(knee: number, note: string): Pose {
  const f = seatedFig(knee);
  const sr = calfPoint(f, 0.86, 12.5);
  const src: V3 = [0, sr[1], sr[2]];
  return f.pose('side', {
    note,
    props: [
      { type: 'pad', from: [0, 46, -24], to: [0, 46, 34], thickness: 8, width: 44 },
      { type: 'pad', from: madd3(pb, [0, 1, 0.14], -2), to: madd3(pb, [0, 1, 0.14], 60), thickness: 8, width: 42 },
      { type: 'pad', from: [0, 74, 22], to: [0, 74, 40], thickness: 7, width: 44 },
      { type: 'frame', from: [-30, 74, 31], to: [-30, 58, 31], width: 3.5 },
      { type: 'frame', from: [0, 42, -10], to: [0, 0, -10], width: 5 },
      { type: 'frame', from: [0, 0, -30], to: [0, 0, 60], width: 5 },
      { type: 'frame', from: [-32, 0, 52], to: SEAT_PIVOT, width: 5 },
      { type: 'frame', from: add3(SEAT_PIVOT, [-4, 0, 0]), to: add3(SEAT_PIVOT, [5, 0, 0]), width: 8 },
      { type: 'frame', from: SEAT_PIVOT, to: [-32, src[1], src[2]], width: 4 },
      { type: 'frame', from: [-32, src[1], src[2]], to: [-22, src[1], src[2]], width: 3 },
      { type: 'roller', at: src, r: 6, length: 44 },
    ],
  });
}
const varSeatedStart = seatedPose(12, 'Seated leg curl, start: sitting upright, thigh pad on the thighs, legs almost straight out in front.');
const varSeated = seatedPose(100, 'Seated leg curl, end: sitting upright (hips bent about 90°), thigh pad on top of the thighs, knees bent about 100°.');

// ---- foot position (lying)
// The foot is a few pixels long at phone size, so the angles are a little exaggerated and a label names each.
// Legs straight: the label goes under the foot, running toward the body (the foot is at the edge of the frame).
const footLabel = (text: string, up = true): Mark[] => [
  up ? { type: 'label', at: { joint: 'toeR', dy: 14 }, text, anchor: 'middle' } : { type: 'label', at: { joint: 'toeR', dy: -14, dz: 2 }, text, anchor: 'start' },
];
const varFlexedStart = lyingPose({ knee: 6, ankle: -20 }, 'Feet flexed, start: toes pulled toward the shins, legs almost straight.', footLabel('toes to shins', false));
const varFlexed = lyingPose({ knee: 118, ankle: -20 }, 'Feet flexed, top: toes kept pulled toward the shins.', footLabel('toes to shins'));
const varPointedStart = lyingPose({ knee: 6, ankle: 50 }, 'Feet pointed, start: toes pointed away, legs almost straight.', footLabel('toes pointed', false));
const varPointed = lyingPose({ knee: 118, ankle: 50 }, 'Feet pointed, top: toes kept pointed.', footLabel('toes pointed'));

export default (): Record<string, Pose> => ({
  start,
  end,
  'hips-lifting-wrong': hipsWrong,
  'hips-lifting-right': hipsRight,
  'knee-off-pivot-wrong': offWrong,
  'knee-off-pivot-right': offRight,
  'var-seated-start': varSeatedStart,
  'var-seated-end': varSeated,
  'var-feet-flexed-start': varFlexedStart,
  'var-feet-flexed-end': varFlexed,
  'var-feet-pointed-start': varPointedStart,
  'var-feet-pointed-end': varPointed,
});
