import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { dist3, figure, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Push-up. Body face down (figure pitch ~80-90°), head toward +z, on the toes: the toe tips are pinned to the floor
 * and the straight body pivots about them. Hands flat on the floor (fingers forward), about 8 cm outside the shoulders.
 * Each pose solves the body pitch that puts the shoulders at a given height; arms are IK onto the planted hands,
 * elbows back toward the feet and about 45° out. Top: arms almost straight; bottom: chest a few cm above the floor.
 */
const TOE_Z = -120;
const TOE_X = 11;
const WRIST_Y = 4.5;
const HAND_DIR: V3 = [0, -0.2, 1];

interface Body {
  flex?: [number, number, number];
  head?: number;
  /** Pin this joint (R side; L mirrored by x) to a point instead of the toe tips. */
  pin?: { joint: 'toeR' | 'kneeR'; at: V3 };
  knee?: number;
  hipFlex?: number;
}

function body(pitch: number, b: Body = {}): Figure {
  const f = figure({ pelvis: [0, 40, 0], pitch })
    .spine({ flex: b.flex ?? [0, 0, 0] })
    .head({ flex: b.head ?? -8 })
    .leg('both', { flex: b.hipFlex ?? 0, knee: b.knee ?? 0, abd: 3, ankle: -55, toeOut: 0 });
  const pin = b.pin ?? { joint: 'toeR', at: [-TOE_X, 1.2, TOE_Z] as V3 };
  f.at(pin.joint, pin.at);
  return f;
}

/** Pitch that puts the right shoulder at height `y`. */
function solve(y: number, b: Body = {}): Figure {
  let lo = 20;
  let hi = 115;
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2;
    if (body(m, b).j('shoulderR')[1] > y) lo = m;
    else hi = m;
  }
  return body((lo + hi) / 2, b);
}

/** Arms onto planted wrists (right side given; left mirrored), elbows toward `pole` (right side). */
function plant(f: Figure, wrist: V3, pole: V3 = [-0.7, 0.4, -1]): Figure {
  f.armTo('R', wrist, { pole, hand: HAND_DIR });
  f.armTo('L', [-wrist[0], wrist[1], wrist[2]], { pole: [-pole[0], pole[1], pole[2]], hand: HAND_DIR });
  // Hands flat on the floor (or the bench), fingers forward: palms down, the wrist bent back about 70-80°.
  f.palm('both', 'down');
  return f;
}

/** Top of a rep with the hands planted at `wrist`: the body pitch that leaves the arms almost straight. */
function topFor(wrist: V3, b: Body = {}, reach = 57.6): Figure {
  let lo = 0;
  let hi = 120;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (dist3(solve(m, b).j('shoulderR'), wrist) < reach) lo = m;
    else hi = m;
  }
  return solve((lo + hi) / 2, b);
}

// Hands planted under the shoulders at the top (wrist 3 cm toward the feet from the shoulder).
const TOP_Y = WRIST_Y + 56.5;
const BOTTOM_Y = 15;
const probe = solve(TOP_Y);
const W: V3 = [-27, WRIST_Y, probe.j('shoulderR')[2] - 3];

const make = (f: Figure, view: Pose['view'], note: string, x: { props?: Prop[]; marks?: Mark[]; camera?: { yaw: number; pitch: number } } = {}): Pose =>
  f.pose(view, { note, ...x });


const startF = plant(solve(TOP_Y), W, [-0.6, 0.4, -1]);
const midF = plant(solve((TOP_Y + BOTTOM_Y) / 2 + 2), W);
// Elbows about 45° from the torso (seen from above), as the elbows-flared fix says.
const endF = plant(solve(BOTTOM_Y), W, [-1, 0.4, -1]);
const start = make(startF, 'side', 'Top: arms straight, body in one line from head to heels, hands under the shoulders.');
const mid = make(midF, 'side', 'Halfway down: hands planted, body still in one line.');
const end = make(endF, 'side', 'Bottom: chest just above the floor, elbows about 45° from the torso.');

// Sagging hips (top): hips dropped below the shoulder-heel line, lower back arched.
const sagWrong = make(plant(solve(TOP_Y, { flex: [-20, -9, 0], head: -12 }), W, [-0.6, 0.4, -1]), 'side', 'Top: hips sagging below the line from shoulders to heels, lower back arched.');
const sagRight = make(startF, 'side', 'Top: a straight line from head to heels, abs and glutes tight.');

// Elbows flared (from above, bottom): a T shape vs an arrow shape.
function flare(f: Figure): Mark[] {
  const sh = f.j('shoulderL');
  const el = f.j('elbowL');
  const deg = (Math.atan2(Math.abs(el[0] - sh[0]), sh[2] - el[2]) * 180) / Math.PI;
  return [{ type: 'angle', at: 'shoulderL', a: 'elbowL', b: { joint: 'shoulderL', dz: -30 }, label: `${Math.round(deg / 5) * 5}°` }];
}
const flaredBody = solve(BOTTOM_Y);
const flaredF = plant(flaredBody, [-34, WRIST_Y, flaredBody.j('shoulderR')[2] + 4], [-1, 0.6, -0.1]);
const flaredWrong = make(flaredF, 'top', 'Seen from above, bottom: upper arms straight out to the sides, about 90° from the torso (a T shape).', { marks: flare(flaredF) });
const flaredRight = make(endF, 'top', 'Seen from above, bottom: upper arms about 45° from the torso (an arrow shape).', { marks: flare(endF) });

// Head dropping (top).
const headWrong = make(plant(solve(TOP_Y, { head: 48 }), W, [-0.6, 0.4, -1]), 'side', 'Top: head hanging toward the floor, neck bent, chin near the chest.');
const headRight = make(startF, 'side', 'Top: head in line with the spine, eyes on the floor just ahead of the hands.');

// ---- variations (bottom)
const WIDE: V3 = [-44, WRIST_Y, W[2] + 2];
const varWideStart = make(plant(topFor(WIDE, {}, 57), WIDE, [-0.9, 0.3, -0.6]), 'front', 'Wide hands, top: hands about 1.5-2 times shoulder width, arms straight and angled out.');
const varWide = make(plant(solve(BOTTOM_Y), WIDE, [-0.9, 0.5, -0.6]), 'front', 'Wide hands, bottom: hands about 1.5-2 times shoulder width, elbows bent less.');
// Narrow hands, halfway down: at the bottom the head and chest hide the hands from every camera, so this figure stops
// halfway, where the front view shows the hands close together under the chest, between the tucked elbows.
const narrowBody = solve((TOP_Y + BOTTOM_Y) / 2 + 2);
const NARROW: V3 = [-9, WRIST_Y, narrowBody.j('shoulderR')[2] - 12];
const varNarrowStart = make(plant(topFor(NARROW), NARROW, [-0.25, 0.2, -1]), 'front', 'Narrow hands, top: arms straight, hands close together under the chest.');
const varNarrow = make(plant(narrowBody, NARROW, [-0.25, 0.4, -1]), 'front', 'Narrow hands, halfway down: hands close together under the chest, elbows tucked along the body.');

// On the knees: knees pinned on the floor, shins resting on it, body straight from knees to head.
const KNEE: V3 = [-11, 5, -70];
const kneesBody = solve(BOTTOM_Y, { pin: { joint: 'kneeR', at: KNEE }, knee: 95 });
const KNEES_B: Body = { pin: { joint: 'kneeR', at: KNEE }, knee: 95 };
const KNEES_W: V3 = [-27, WRIST_Y, kneesBody.j('shoulderR')[2] - 9];
// The shins stay where they are on the way up: as the body tips up about the knees, the knee bend changes to match.
const shinAngle = (f: Figure) => {
  const d = sub3(f.j('ankleR'), f.j('kneeR'));
  return (Math.atan2(d[1], -d[2]) * 180) / Math.PI;
};
let kneesTopB: Body = KNEES_B;
for (let i = 0; i < 6; i++) {
  const err = shinAngle(topFor(KNEES_W, kneesTopB)) - shinAngle(kneesBody);
  kneesTopB = { ...kneesTopB, knee: (kneesTopB.knee ?? 95) - err };
}
const varKneesStart = make(plant(topFor(KNEES_W, kneesTopB), KNEES_W, [-0.6, 0.4, -1]), 'side', 'On the knees, top: arms straight, knees on the floor, body straight from knees to head.');
const varKnees = make(plant(kneesBody, KNEES_W), 'side', 'On the knees, bottom: knees on the floor, body straight from knees to head.');

// Hands on a bench (incline): wrists on a 45 cm bench, body angled up ~27°.
const BENCH_H = 45;
const inclBody = solve(BENCH_H + 17);
const inclW: V3 = [-27, BENCH_H + WRIST_Y, inclBody.j('shoulderR')[2] - 9];
const INCL_BENCH: Prop[] = [{ type: 'box', at: [0, 0, inclW[2] + 12], size: [110, BENCH_H, 40] }];
const varInclineStart = make(plant(topFor(inclW), inclW, [-0.6, 0.4, -1]), 'side', 'Hands on a bench (incline), top: arms straight, body straight and angled up.', { props: INCL_BENCH });
const varIncline = make(plant(inclBody, inclW), 'side', 'Hands on a bench (incline), bottom: chest near the bench edge, body straight and angled up.', { props: INCL_BENCH });

// Feet on a bench (decline): toes on a 45 cm bench, body angled down.
// Bottom stopped a little higher than on the floor, so the head (lower than the shoulders here) stays off the floor.
const declBody = solve(BOTTOM_Y + 8, { pin: { joint: 'toeR', at: [-TOE_X, BENCH_H + 1.2, TOE_Z + 10] } });
const DECL_B: Body = { pin: { joint: 'toeR', at: [-TOE_X, BENCH_H + 1.2, TOE_Z + 10] } };
const DECL_W: V3 = [-27, WRIST_Y, declBody.j('shoulderR')[2] - 9];
const DECL_BENCH: Prop[] = [{ type: 'box', at: [0, 0, TOE_Z + 2], size: [60, BENCH_H, 40] }];
const varDeclineStart = make(plant(topFor(DECL_W, DECL_B), DECL_W, [-0.6, 0.4, -1]), 'side', 'Feet on a bench (decline), top: arms straight, body straight and angled down.', { props: DECL_BENCH });
const varDecline = make(plant(declBody, DECL_W), 'side', 'Feet on a bench (decline), bottom: body straight and angled down, more weight on the hands.', { props: DECL_BENCH });

export default (): Record<string, Pose> => ({
  start,
  mid,
  end,
  'sagging-hips-wrong': sagWrong,
  'sagging-hips-right': sagRight,
  'elbows-flared-wrong': flaredWrong,
  'elbows-flared-right': flaredRight,
  'head-dropping-wrong': headWrong,
  'head-dropping-right': headRight,
  'var-wide-hands-start': varWideStart,
  'var-wide-hands-end': varWide,
  'var-narrow-hands-start': varNarrowStart,
  'var-narrow-hands-end': varNarrow,
  'var-knees-start': varKneesStart,
  'var-knees-end': varKnees,
  'var-hands-elevated-start': varInclineStart,
  'var-hands-elevated-end': varIncline,
  'var-feet-elevated-start': varDeclineStart,
  'var-feet-elevated-end': varDecline,
});
