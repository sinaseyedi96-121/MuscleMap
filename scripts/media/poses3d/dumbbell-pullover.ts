import type { Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, madd3, mul3, norm3, type Figure, type V3 } from '../fk3d';

/*
 * Dumbbell pullover lying along a flat bench (pad top y = 44), head supported, feet flat on the floor, head toward −z
 * (same bench and body as the barbell bench press reference). One dumbbell held in both hands under its top plate;
 * the handle runs along the arms, the dumbbell hanging from the hands toward the shoulders.
 * Start: arms over the chest (about 80° from the torso), elbows bent ~18°. End: arms lowered in an arc behind the
 * head until the upper arms are about level with the head (about 170°), same elbow bend.
 */
const BENCH: Prop[] = [
  { type: 'frame', from: [0, 36, -82], to: [0, 0, -82], width: 3 },
  { type: 'frame', from: [0, 36, 0], to: [0, 0, 0], width: 3 },
  { type: 'pad', from: [0, 40, -95], to: [0, 40, 12], thickness: 8, width: 28 },
];
const DEG = Math.PI / 180;

interface Body {
  pitch?: number;
  spine?: [number, number, number];
  head?: number;
  neckAt?: V3;
}
function lifter(b: Body = {}): Figure {
  const f = figure({ pelvis: [0, 57, 0], pitch: b.pitch ?? -90 })
    .spine({ flex: b.spine ?? [10.8, -14, -0.2] })
    .head({ flex: b.head ?? 10 });
  if (b.neckAt) f.at('neck', b.neckAt);
  for (const s of ['R', 'L'] as const) {
    const sgn = s === 'R' ? -1 : 1;
    f.legTo(s, [sgn * 22, 7, 38], { foot: 'flat', toeOut: 15, pole: [sgn * 0.3, 1, 0.4] });
  }
  return f;
}

/**
 * Both hands on the dumbbell at `elev` degrees of shoulder flexion (measured in the upper-trunk frame: 90 = arms
 * perpendicular to the torso, 180 = overhead in line with it). `out` flares the elbows out to the sides.
 */
function hold(f: Figure, elev: number, out = 0.3, reach = 56): Figure {
  const c = f.frame('chest');
  const e = elev * DEG;
  const d = norm3(add3(mul3(c.y, -Math.cos(e)), mul3(c.z, Math.sin(e))));
  const ant = norm3(add3(mul3(c.z, Math.cos(e)), mul3(c.y, Math.sin(e))));
  const sh = mul3(add3(f.j('shoulderR'), f.j('shoulderL')), 0.5);
  const grip = madd3(sh, d, reach);
  for (const s of ['R', 'L'] as const) {
    const sgn = s === 'R' ? -1 : 1;
    const lat = mul3(c.x, sgn); // toward this side
    f.armTo(s, madd3(grip, lat, 4.5), { pole: add3(mul3(ant, -1), mul3(lat, out)), hand: d });
  }
  return f;
}
/** The dumbbell: handle along the arms, centre 11 cm from the hands toward the shoulders. */
function dumbbell(f: Figure): Prop {
  const j = f.joints();
  const hands = mul3(add3(j.handR, j.handL), 0.5);
  const sh = mul3(add3(j.shoulderR, j.shoulderL), 0.5);
  const d = norm3(add3(hands, mul3(sh, -1)));
  return { type: 'dumbbell', at: madd3(hands, d, -11), axis: d };
}
/** Both hands wrapped around the handle under the top plate: palms facing each other (toward the midline). */
const pose = (f: Figure, view: Pose['view'], note: string, bench: Prop[] = BENCH): Pose =>
  f.palm('both', 'in').pose(view, { note, props: [...bench, dumbbell(f)] });

const startF = hold(lifter(), 80);
const endF = hold(lifter(), 168);

const start = pose(startF, 'side', 'Start: lying along the bench, head supported, one dumbbell held in both hands over the chest, elbows slightly bent.');
const end = pose(endF, 'side', 'End: dumbbell lowered in an arc behind the head until the upper arms are about level with the head, same elbow bend.');

const deepWrong = pose(hold(lifter(), 205), 'side', 'End: dumbbell sunk well below the bench behind the head, upper arms far past the head line.');
const deepRight = pose(endF, 'side', 'End: upper arms about level with the head, dumbbell at about bench height.');

// Ribs flaring: lower back arched off the bench, ribs lifted, upper back and hips still on the bench.
// Pelvis on the bench, tipped (pitch solved) so the base of the neck stays at its height on the bench: the arch lifts
// the lower back and ribs.
const neck = endF.j('neck');
const ARCH: [number, number, number] = [-20, -42, 10];
function arched(): Figure {
  let lo = -110;
  let hi = -60;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (lifter({ pitch: m, spine: ARCH }).j('neck')[1] < neck[1]) lo = m;
    else hi = m;
  }
  return lifter({ pitch: (lo + hi) / 2, spine: ARCH, head: 14 });
}
const flareWrong = pose(hold(arched(), 172), 'side', 'End: lower back arched off the bench, ribs lifted.');
const flareRight = pose(endF, 'side', 'End: lower back on the bench in its natural curve, ribs down.');

const varOutStart = pose(hold(lifter(), 80, 4, 46), 'top', 'Elbows out, start: dumbbell over the chest, elbows bent more and pointing out to the sides.');
const varOutEnd = pose(hold(lifter(), 165, 4, 46), 'top', 'Elbows out, end: elbows flared out wider than the shoulders.');

// Across the bench: only the upper back on it, hips lower, knees about 90°, feet flat. The bench runs along x.
function across(elev: number): Figure {
  const f = figure({ pelvis: [0, 40, 0], pitch: -74 }).spine({ flex: [2, -6, 0] }).head({ flex: 18 });
  f.at('thorax', [0, 56, -30]);
  const pel = f.j('pelvis');
  for (const s of ['R', 'L'] as const) {
    const sgn = s === 'R' ? -1 : 1;
    f.legTo(s, [sgn * 18, 7, pel[2] + 44], { foot: 'flat', toeOut: 12, pole: [sgn * 0.2, 1, 0.3] });
  }
  return hold(f, elev);
}
const acrossF = across(80);
const tz = acrossF.j('thorax')[2];
const ACROSS_BENCH: Prop[] = [
  { type: 'pad', from: [-55, 40, tz - 3], to: [55, 40, tz - 3], thickness: 8, width: 28, widthAxis: [0, 0, 1] },
  { type: 'frame', from: [-42, 36, tz - 3], to: [-42, 0, tz - 3], width: 3 },
  { type: 'frame', from: [42, 36, tz - 3], to: [42, 0, tz - 3], width: 3 },
];
const varAcrossStart = pose(acrossF, 'side', 'Across the bench, start: only the upper back on the bench, hips lower, knees about 90°, feet flat.', ACROSS_BENCH);
const varAcrossEnd = pose(across(168), 'side', 'Across the bench, end: dumbbell lowered behind the head, hips still low and steady.', ACROSS_BENCH);

export default (): Record<string, Pose> => ({
  start,
  end,
  'too-far-back-wrong': deepWrong,
  'too-far-back-right': deepRight,
  'ribs-flaring-wrong': flareWrong,
  'ribs-flaring-right': flareRight,
  'var-elbows-out-start': varOutStart,
  'var-elbows-out-end': varOutEnd,
  'var-across-bench-start': varAcrossStart,
  'var-across-bench-end': varAcrossEnd,
});
