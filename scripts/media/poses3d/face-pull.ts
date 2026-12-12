import type { Pose, Prop } from '../../../src/schema/pose';
import { add3, dot3, figure, len3, madd3, mul3, norm3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Face pull with a rope on a cable pulley at face height (pulley at y = 158, z = 112, on a column in front).
 * Standing tall, feet hip-width, abs braced. Rope: two strands (fixed length) from the hands to a knot on the line
 * toward the pulley, the cable from the knot to the pulley. Neutral grip on the rope ends.
 * Start: arms straight toward the pulley. Mid: elbows high and out, rope coming to the face.
 * End: rope pulled apart, arms turned back, hands beside the ears (double-biceps shape), elbows at shoulder height.
 */
const PULLEY: V3 = [0, 158, 112];

interface Stand {
  pitch?: number;
  spine?: [number, number, number];
  head?: number;
  protract?: number;
  pelvis?: V3;
}
function standing(s: Stand = {}): Figure {
  return figure({ pelvis: s.pelvis ?? [0, 92.4, -1], pitch: s.pitch ?? 1 })
    .spine({ flex: s.spine ?? [0, 0, 0] })
    .head({ flex: s.head ?? -2 })
    .shoulder('both', { protract: s.protract ?? 0 })
    .legTo('R', [-11, 7, 0], { foot: 'flat' })
    .legTo('L', [11, 7, 0], { foot: 'flat' });
}
/** Both wrists on mirrored points (x given for the right side as a positive distance), elbows toward `pole`. */
function wrists(f: Figure, p: (sh: V3) => V3, pole: V3, hand?: V3): Figure {
  for (const s of ['R', 'L'] as const) {
    const sgn = s === 'R' ? -1 : 1;
    const w = p(f.j(`shoulder${s}`));
    f.armTo(s, [sgn * w[0], w[1], w[2]], { pole: [-sgn * pole[0], pole[1], pole[2]], hand: hand ? [sgn * -hand[0], hand[1], hand[2]] : undefined });
  }
  return f;
}

const COLUMN: Prop[] = [
  { type: 'frame', from: [0, 0, 120], to: [0, 205, 120], width: 7 },
  { type: 'frame', from: [0, PULLEY[1], 120], to: PULLEY, width: 4 },
  { type: 'frame', from: [0, 2, 100], to: [0, 2, 150], width: 6 },
  { type: 'stack', at: [0, 0, 138], h: 100 },
];
/** Length of each rope strand, hand to knot (cm). */
const STRAND = 45;
/**
 * The rope as a V: each strand runs from a hand to the knot, which sits on the line from the hands toward the pulley
 * at the distance that keeps both strands STRAND long. With the hands beside the ears the knot is then about 20 cm in
 * front of the face, so neither the strands nor the cable cross the head; as the hands come together the V narrows
 * and the knot moves toward the pulley (never past it).
 */
function rope(f: Figure): Prop[] {
  const hR = f.j('handR');
  const hL = f.j('handL');
  const m = mul3(add3(hR, hL), 0.5);
  const toPulley = sub3(PULLEY, m);
  const u = norm3(toPulley);
  const d = sub3(m, hR);
  const ud = dot3(u, d);
  let t = -ud + Math.sqrt(Math.max(0, ud * ud - dot3(d, d) + STRAND * STRAND));
  t = Math.min(t, len3(toPulley) - 4);
  const knot = madd3(m, u, t).map((v) => Math.round(v * 10) / 10) as V3;
  return [
    { type: 'frame', from: 'handR', to: knot, width: 2.2 },
    { type: 'frame', from: 'handL', to: knot, width: 2.2 },
    { type: 'cable', from: knot, to: PULLEY, handle: 'none' },
  ];
}
/** Neutral grip on the rope ends: palms facing each other (toward the midline) all through the pull. */
const pose = (f: Figure, view: Pose['view'], note: string): Pose => f.palm('both', 'in').pose(view, { note, props: [...COLUMN, ...rope(f)] });

// Start: arms straight forward toward the pulley (slightly up), thumbs up.
const startF = wrists(standing({ protract: 12 }), (sh) => [9, sh[1] + 8, sh[2] + 56.5], [-0.6, -1, 0], [0.4, 0, 1]);
// Mid: elbows high and out, hands in front of the face.
const midF = wrists(standing(), (sh) => [16, sh[1] + 8, sh[2] + 30], [-1, -0.05, -0.2], [0.3, 0.6, 1]);
// End: hands beside the ears, forearms pointing up, elbows at shoulder height and out to the sides.
const END_W = (sh: V3): V3 => [33, sh[1] + 23, sh[2] + 2];
const endF = wrists(standing({ protract: -14 }), END_W, [-1, -0.25, 0.1], [0, 1, 0.3]);

const start = pose(startF, 'three-quarter', 'Start: standing tall, arms straight toward the pulley at face height, holding the rope ends.');
const mid = pose(midF, 'three-quarter', 'Halfway: elbows high and out, rope coming toward the face.');
const end = pose(endF, 'three-quarter', 'End: rope pulled apart, hands beside the ears, elbows at shoulder height, shoulder blades squeezed.');

// Leaning far back to move the weight.
const leanF = wrists(standing({ pelvis: [0, 91.5, 4], pitch: -18, spine: [-8, -6, -2], head: 6, protract: -14 }), END_W, [-1, -0.25, 0.1], [0, 1, 0.3]);
for (const s of ['R', 'L'] as const) leanF.legTo(s, [s === 'R' ? -11 : 11, 7, 0], { foot: 'flat' });
const leanWrong = pose(leanF, 'side', 'End: torso leaning far back, using body weight to move the rope.');
const leanRight = pose(endF, 'side', 'End: standing tall, torso still.');

// Elbows low: rope pulled to the chest, elbows below the hands, shoulders rolled forward.
const lowF = wrists(standing({ protract: 12, spine: [0, 3, 6], head: 4 }), (sh) => [12, sh[1] - 18, sh[2] + 20], [-0.5, -1, -0.3], [0.3, 0.4, 1]);
const lowWrong = pose(lowF, 'side', 'End: elbows below the hands, rope pulled to the chest, shoulders rolled forward.');
const lowRight = pose(endF, 'side', 'End: elbows at about shoulder height, hands beside the ears.');

// Without rotation (high row): hands in front of the face, elbows high and out, forearms pointing forward.
const highF = wrists(standing({ protract: -14 }), (sh) => [15, sh[1] + 6, sh[2] + 24], [-1, 0.1, -0.45], [0.2, 0.3, 1]);
const varHighStart = pose(startF, 'top', 'Without rotation, start: arms straight toward the pulley, holding the rope ends.');
const varHighEnd = pose(highF, 'top', 'Without rotation, end: rope pulled to the face, elbows high and out, forearms pointing forward, hands in front of the face.');

export default (): Record<string, Pose> => ({
  start,
  mid,
  end,
  'leaning-back-wrong': leanWrong,
  'leaning-back-right': leanRight,
  'elbows-low-wrong': lowWrong,
  'elbows-low-right': lowRight,
  'var-without-rotation-start': varHighStart,
  'var-without-rotation-end': varHighEnd,
});
