import type { Pose, Prop } from '../../../src/schema/pose';
import { dist3, figure, madd3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Inverted row under a bar fixed in a rack at y = 100 (along x). The lifter lies face up under it (head toward −z),
 * heels on the floor, body straight from head to heels. Overhand grip a little wider than the shoulders.
 * The heels are the pivot: they stay on the same spot from start to end; only the body angle changes.
 * Start: arms straight, body about 15-20° above the floor. End: chest at the bar, elbows bent and driven back
 * about 45° from the torso, body still straight.
 */
const BAR_Y = 100;
const HEEL: V3 = [0, 8, 0]; // ankle height with the heel on the floor; x mirrored per side
const STANCE = 10;

type Grip = 'overhand' | 'underhand';
const GRIPS: Record<Grip, { x: number; hand: V3; pole: V3 }> = {
  // Palms facing the feet: knuckles wrap over the bar toward the head (−z).
  overhand: { x: 30, hand: [0, 6.5, -3.5], pole: [-0.8, -1, 0.35] },
  // Palms facing the head.
  underhand: { x: 21, hand: [0, 6.5, 3.5], pole: [-0.3, -1, 0.6] },
};

interface Body {
  spine?: [number, number, number];
  head?: number;
  hip?: number;
  protract?: number;
}
/** Straight body at `a` degrees above the floor with its heels on HEEL (or wherever `place` puts it). */
function body(a: number, b: Body, legs: 'straight' | 'bent' = 'straight'): Figure {
  const f = figure({ pelvis: [0, 60, 0], pitch: -90 + a })
    .spine({ flex: b.spine ?? [0, 0, 0] })
    .head({ flex: b.head ?? 0 })
    .shoulder('both', { protract: b.protract ?? 0 });
  if (legs === 'straight') f.leg('both', { flex: b.hip ?? 0, abd: 2, knee: 0, ankle: 0, toeOut: 6 });
  else f.leg('both', { flex: b.hip ?? 0, abd: 3, knee: 95, ankle: -10, toeOut: 6 });
  return f;
}
const chestPoint = (f: Figure): V3 => {
  const c = f.frame('chest');
  return madd3(madd3(c.o, c.y, -15), c.z, 11);
};

function arms(f: Figure, grip: Grip, barZ: number): Figure {
  const g = GRIPS[grip];
  for (const s of ['R', 'L'] as const) {
    const sgn = s === 'R' ? -1 : 1;
    f.armTo(s, [sgn * g.x, BAR_Y - 3.2, barZ], { pole: [-sgn * g.pole[0], g.pole[1], g.pole[2]], hand: g.hand });
  }
  return f;
}

/** Heels on `heel`; body angle solved so that the right shoulder is `reach` cm from the right wrist on the bar. */
function hangFrom(heel: V3, reach: number, b: Body, barZ: number, grip: Grip = 'overhand'): Figure {
  const wrist: V3 = [-GRIPS[grip].x, BAR_Y - 3.2, barZ];
  const build = (a: number) => body(a, b).at('ankleR', [-STANCE, heel[1], heel[2]]);
  let lo = -10;
  let hi = 60;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (dist3(build(m).j('shoulderR'), wrist) > reach) lo = m;
    else hi = m;
  }
  return arms(build((lo + hi) / 2), grip, barZ);
}
/** Chest at the bar (`short` cm below it), heels on the floor: body angle solved for the heel height. */
function chestTo(b: Body, barZ: number, grip: Grip = 'overhand', short = 0): Figure {
  const target: V3 = [0, BAR_Y - 2 - short, barZ];
  const build = (a: number) => {
    const f = body(a, b);
    const shift = sub3(target, chestPoint(f));
    return f.at('pelvis', madd3(f.j('pelvis'), shift, 1));
  };
  let lo = -10;
  let hi = 80;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (build(m).j('ankleR')[1] > HEEL[1]) lo = m;
    else hi = m;
  }
  return arms(build((lo + hi) / 2), grip, barZ);
}

// The end pose sets where the bar is (over the chest with the heels at z = 0).
const END: Body = { protract: -14 };
const endF = chestTo(END, 0);
const BAR_Z = chestPoint(endF)[2];
// Shift so the heels are at z = 0 in the end pose: redo with the bar where it landed relative to the heels.
const heelZ = endF.j('ankleR')[2];
const barZ = BAR_Z - heelZ;
const endFig = chestTo(END, barZ);
const startFig = hangFrom(HEEL, 58.3, { protract: 10 }, barZ);

const RACK: Prop[] = [
  { type: 'bar', at: [0, BAR_Y, barZ], length: 140 },
  { type: 'frame', from: [-62, 0, barZ], to: [-62, 180, barZ], width: 4 },
  { type: 'frame', from: [62, 0, barZ], to: [62, 180, barZ], width: 4 },
  { type: 'frame', from: [-62, 2, barZ - 35], to: [-62, 2, barZ + 35], width: 5 },
  { type: 'frame', from: [62, 2, barZ - 35], to: [62, 2, barZ + 35], width: 5 },
];
const pose = (f: Figure, view: Pose['view'], note: string, extra: Prop[] = []): Pose => f.pose(view, { note, props: [...RACK, ...extra] });

const start = pose(startFig, 'side', 'Start: hanging under the bar with straight arms, body straight from head to heels, heels on the floor.');
const end = pose(endFig, 'side', 'End: chest pulled up to the bar, elbows bent and driven back about 45° from the torso, body still straight.');

// Sagging hips: the hips drop below the head-heel line (hips bend) while the chest is at the bar.
const sagWrong = pose(chestTo({ ...END, hip: 30, spine: [6, 0, 0] }, barZ), 'side', 'End: hips sagging well below the line from head to heels.');
const sagRight = pose(endFig, 'side', 'End: a straight line from head to heels.');

const craneWrong = pose(chestTo({ ...END, head: -38, spine: [0, 0, 6] }, barZ, 'overhand', 9), 'side', 'End: chin pushed up toward the bar, head bent back, chest still short of the bar.');
const craneRight = pose(endFig, 'side', 'End: head in line with the body, chest at the bar.');

// ---- variations
const varUnder = pose(chestTo(END, barZ, 'underhand'), 'three-quarter', 'Underhand grip, end: palms facing the head, hands about shoulder-width, elbows close to the body.');

// Knees bent ~90°, feet flat: straight line from shoulders to knees, shoulders under the bar.
function kneesBent(): Figure {
  const wrist: V3 = [-GRIPS.overhand.x, BAR_Y - 3.2, barZ];
  const build = (a: number) => {
    const f = body(a, { protract: 10 }, 'bent');
    const ank = f.j('ankleR');
    // Feet on the floor; shoulders straight under the bar.
    const sh = f.j('shoulderR');
    return f.at('pelvis', madd3(f.j('pelvis'), [0, 7 - ank[1], barZ - sh[2]], 1));
  };
  let lo = -30;
  let hi = 40;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (dist3(build(m).j('shoulderR'), wrist) > 58.3) lo = m;
    else hi = m;
  }
  const f = build((lo + hi) / 2);
  // Feet flat, toes pointing away from the head (+z).
  for (const s of ['R', 'L'] as const) f.legTo(s, f.j(`ankle${s}`), { foot: [s === 'R' ? -0.12 : 0.12, -0.21, 1], pole: [s === 'R' ? -0.2 : 0.2, 1, 0] });
  return arms(f, 'overhand', barZ);
}
const varKnees = pose(kneesBent(), 'side', 'Knees bent about 90°, feet flat on the floor, straight line from shoulders to knees.');

// Feet raised on a flat bench (pad top 44 cm): body about horizontal.
const raisedF = hangFrom([0, 51, 0], 58.3, { protract: 10 }, barZ);
const heelZr = raisedF.j('ankleR')[2];
const varRaised = pose(raisedF, 'side', 'Feet raised: heels on a bench, body about horizontal, arms straight.', [
  { type: 'pad', from: [0, 40, heelZr - 25], to: [0, 40, heelZr + 30], thickness: 8, width: 28 },
  { type: 'frame', from: [0, 36, heelZr - 15], to: [0, 0, heelZr - 15], width: 3 },
  { type: 'frame', from: [0, 36, heelZr + 20], to: [0, 0, heelZr + 20], width: 3 },
]);

export default (): Record<string, Pose> => ({
  start,
  end,
  'sagging-hips-wrong': sagWrong,
  'sagging-hips-right': sagRight,
  'neck-craning-wrong': craneWrong,
  'neck-craning-right': craneRight,
  'var-underhand': varUnder,
  'var-knees-bent': varKnees,
  'var-feet-elevated': varRaised,
});
