import type { Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure } from '../fk3d';

/*
 * Mountain climber, head toward +z, in a straight-arm plank: hands under the shoulders, body straight from head to
 * the heel of the back leg. Start: right knee driven toward the chest, left leg long behind on its toes. End: legs
 * switched. The knee-in foot stays just off the floor.
 */
const sides = ['R', 'L'] as const;
const sg = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);

interface Opt {
  /** Which knee is in. */
  knee: 'R' | 'L';
  flex?: [number, number, number];
  twist?: [number, number, number];
  head?: number;
  /** Hip flexion of the back leg (pike +, sag −). */
  backHip?: number;
  /** Knee-in foot: ankle distance in front of the hip, its height, and its distance from the midline. */
  ankleZ?: number;
  ankleY?: number;
  /** Knee driven across, toward the opposite elbow. */
  cross?: boolean;
  /** Height of the surface under the hands. */
  surface?: number;
}

function climber(o: Opt): Figure {
  const backSide = o.knee === 'R' ? 'L' : 'R';
  const shoulderY = 65.2 + (o.surface ?? 0);
  const build = (pitch: number): Figure =>
    figure({ pelvis: [0, 30, 0], pitch })
      .spine({ flex: o.flex ?? [0, 0, 4], twist: o.twist ?? [0, 0, 0] })
      .head({ flex: o.head ?? -8 })
      .shoulder('both', { protract: 8 })
      .leg(backSide, { flex: o.backHip ?? 0, knee: 0, ankle: -22, abd: 2, toeOut: 0 })
      .at(`toe${backSide}`, [sg(backSide) * 11, 1.5, 0]);
  let lo = 30;
  let hi = 125;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (build(m).j('shoulderR')[1] > shoulderY) lo = m;
    else hi = m;
  }
  const f = build((lo + hi) / 2);
  const k = sg(o.knee);
  const hip = f.j(`hip${o.knee}`);
  f.legTo(o.knee, [o.cross ? k * 1 : k * 9, o.ankleY ?? 20, hip[2] + (o.ankleZ ?? 8)], {
    pole: o.cross ? [-k * 0.55, 0.1, 1] : [k * 0.05, 0.1, 1],
    foot: [0, -0.8, 0.6],
  });
  for (const s of sides) {
    const sh = f.j(`shoulder${s}`);
    f.armTo(s, [sh[0] * 0.98, 6.5 + (o.surface ?? 0), sh[2] + 1], { pole: [0, 0, -1], hand: [-sg(s) * 0.1, -0.1, 1] });
    f.palm(s, 'down');
  }
  return f;
}
/**
 * Halfway through the switch: hands and shoulders where they are in `from`, hips a little higher, both knees bent and
 * both feet off the floor side by side.
 */
function switching(o: { cross?: boolean; surface?: number } = {}): Figure {
  const from = climber({ knee: 'R', ...o });
  const chest = from.frame('pelvis').y;
  const pitch = (Math.atan2(chest[2], chest[1]) * 180) / Math.PI + 9;
  const f = figure({ pelvis: [0, 30, 0], pitch }).spine({ flex: [0, 0, 0] }).head({ flex: -12 }).shoulder('both', { protract: 8 });
  f.at('shoulderR', from.j('shoulderR'));
  for (const s of sides) {
    const hip = f.j(`hip${s}`);
    f.legTo(s, [sg(s) * (o.cross ? 6 : 10), 28, hip[2] - (o.surface ? 30 : 45)], { pole: [sg(s) * 0.05, 0.1, 1], foot: [0, -0.8, 0.6] });
    f.armTo(s, from.j(`wrist${s}`), { pole: [0, 0, -1], hand: [-sg(s) * 0.1, -0.1, 1] });
    f.palm(s, 'down');
  }
  return f;
}
const pose = (f: Figure, view: Pose['view'], note: string, props?: Prop[], camera?: { yaw: number; pitch: number }): Pose => f.pose(view, { note, props, camera });

const startF = climber({ knee: 'R' });
const endF = climber({ knee: 'L' });
const start = pose(startF, 'side', 'Straight-arm plank, right knee driven toward the chest, left leg long behind.');
const end = pose(endF, 'side', 'Legs switched: left knee toward the chest, right leg long behind, hips at the same height.');

const mid = pose(switching(), 'side', 'Halfway through the switch: both knees bent, feet off the floor, hands and shoulders still.');

const pikeWrong = pose(climber({ knee: 'R', backHip: 48, flex: [4, 4, 4], head: 4, ankleZ: 14 }), 'side', 'Hips pushed up high, body in an upside-down V.');
const pikeRight = pose(startF, 'side', 'Hips level with the line from shoulders to heel.');

const sagWrong = pose(climber({ knee: 'R', backHip: -14, flex: [-14, -12, 2], head: -14 }), 'side', 'Hips dropped toward the floor, lower back arched.');
const sagRight = pose(startF, 'side', 'Straight line from shoulders to the heel of the back leg.');

// Cross-body: the thigh swings in under the trunk toward the opposite elbow; the lower trunk turns a little with it.
const cross = (knee: 'R' | 'L', note: string): Pose => pose(climber({ knee, cross: true }), 'back', note);

const BENCH_TOP = 42;
const benchF = climber({ knee: 'R', surface: BENCH_TOP });
const handZ = benchF.j('wristR')[2] + 6;
const BENCH: Prop[] = [
  { type: 'pad', from: [-55, BENCH_TOP - 4, handZ], to: [55, BENCH_TOP - 4, handZ], thickness: 8, width: 28 },
  { type: 'frame', from: [-42, BENCH_TOP - 8, handZ], to: [-42, 0, handZ], width: 4 },
  { type: 'frame', from: [42, BENCH_TOP - 8, handZ], to: [42, 0, handZ], width: 4 },
];

export default (): Record<string, Pose> => ({
  start,
  mid,
  end,
  'hips-too-high-wrong': pikeWrong,
  'hips-too-high-right': pikeRight,
  'hips-sagging-wrong': sagWrong,
  'hips-sagging-right': sagRight,
  'var-cross-body-start': cross('R', 'Cross-body: right knee driven toward the left elbow, hands and shoulders still.'),
  'var-cross-body-mid': pose(switching({ cross: true }), 'back', 'Cross-body: halfway through the switch.'),
  'var-cross-body-end': cross('L', 'Cross-body: left knee driven toward the right elbow, hands and shoulders still.'),
  'var-hands-raised-start': pose(benchF, 'side', 'Hands on a flat bench: right knee toward the chest, body in a straight, steeper line.', BENCH),
  'var-hands-raised-mid': pose(switching({ surface: BENCH_TOP }), 'side', 'Hands on a flat bench: halfway through the switch.', BENCH),
  'var-hands-raised-end': pose(climber({ knee: 'L', surface: BENCH_TOP }), 'side', 'Hands on a flat bench: legs switched.', BENCH),
});
