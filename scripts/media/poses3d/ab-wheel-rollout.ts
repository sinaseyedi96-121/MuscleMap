import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure, type V3 } from '../fk3d';

/*
 * Ab-wheel rollout from the knees, face down, rolling toward +z. Knees on the floor (on a pad) hip-width apart at
 * z = 0, shins and insteps flat behind. Start: hips over the knees, arms straight down, hands on the wheel handles
 * on the floor under the shoulders. End: rolled out, thighs and trunk nearly in one line about 15° above the floor,
 * arms reaching forward toward overhead, wheel well in front of the head, back flat.
 */
const sides = ['R', 'L'] as const;
const sg = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);
const DEG = Math.PI / 180;
const WHEEL_Y = 10; // wrist (handle) height: the wheel's axle
const GRIP_X = 13;
const PAD: Prop = { type: 'box', at: [0, 0, -6], size: [46, 2, 26] };
const WHEEL: Prop = { type: 'wheel', at: { mid: ['wristR', 'wristL'] }, axis: [1, 0, 0] };

interface Opt {
  /** Thigh tilt forward from vertical, degrees (hips in front of the knees). */
  thigh: number;
  /** Trunk pitch (degrees forward from upright). */
  pitch: number;
  flex?: [number, number, number];
  head?: number;
  /** Wheel position along z; default: under the shoulders (start) or solved from the reach. */
  wheelZ?: number;
  /** Leave the arms for later (while solving). */
  noArms?: boolean;
}
function kneeling(o: Opt): Figure {
  const t = o.thigh * DEG;
  const pelvis: V3 = [0, 6 + 44 * Math.cos(t), 44 * Math.sin(t)];
  const f = figure({ pelvis, pitch: o.pitch })
    .spine({ flex: o.flex ?? [2, 2, 3] })
    .head({ flex: o.head ?? -4 })
    .shoulder('both', { protract: 6, elevate: 4 });
  for (const s of sides) f.legTo(s, [sg(s) * 11, 8, -42.9], { pole: [0, -0.7, 0.7], foot: [0, -0.25, -1] });
  if (!o.noArms) wheel(f, o.wheelZ);
  return f;
}
/** Hands on the wheel handles: under the shoulders, or as far forward as `z`, or as far as the arms reach. */
function wheel(f: Figure, z?: number): void {
  const sh = f.j('shoulderR');
  const reach = 58.6;
  const dy = sh[1] - WHEEL_Y;
  const wz = z ?? (dy < reach ? sh[2] + Math.sqrt(reach * reach - dy * dy) : sh[2]);
  for (const s of sides) f.armTo(s, [sg(s) * GRIP_X, WHEEL_Y, wz], { pole: [sg(s) * 0.2, -0.3, -1], hand: [-sg(s) * 0.2, 0.1, 1] });
  // Overhand on the handles: palms down, knuckles forward.
  f.palm('both', 'down');
}
const pose = (f: Figure, note: string, marks?: Mark[], props: Prop[] = [PAD, WHEEL]): Pose => f.pose('side', { note, props, marks });

/** Start: trunk pitched so the shoulders sit right above the wheel with straight arms. */
function startFig(): Figure {
  let lo = 40;
  let hi = 110;
  const build = (p: number) => kneeling({ thigh: 2, pitch: p, flex: [6, 6, 4], head: 0, noArms: true });
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (build(m).j('shoulderR')[1] > WHEEL_Y + 58.4) lo = m;
    else hi = m;
  }
  const f = build((lo + hi) / 2);
  wheel(f, f.j('shoulderR')[2]);
  return f;
}
const startF = startFig();
const endF = kneeling({ thigh: 74, pitch: 74, flex: [2, 0, 2], head: -10 });
const start = pose(startF, 'Start: kneeling, hips over the knees, arms straight, hands on the wheel under the shoulders.');
const end = pose(endF, 'Rolled out: body nearly straight from knees to shoulders, arms reaching forward, wheel well in front of the head.');

const LINE: Mark[] = [{ type: 'line', from: 'kneeR', to: 'shoulderR', dashed: true }];
const sagWrong = pose(kneeling({ thigh: 81, pitch: 90, flex: [-14, -14, -4], head: -16 }), 'Hips dropped below the knee–shoulder line, lower back clearly arched.', LINE);
const sagRight = pose(endF, 'A straight line from knees to shoulders, pelvis tucked.', LINE);

const pikeWrong = pose(kneeling({ thigh: 14, pitch: 82, flex: [6, 6, 4], head: -6 }), 'Hips pushed back and up, bent about 90°, arms only partly forward.');
const pikeRight = pose(endF, 'Hips extended and moved forward with the wheel.');

// From the feet: a pike with straight legs, hips high, hands on the wheel.
function standingFig(): Figure {
  const build = (p: number) =>
    figure({ pelvis: [0, 84, 0], pitch: p })
      .spine({ flex: [6, 6, 4] })
      .head({ flex: -10 })
      .shoulder('both', { protract: 6, elevate: 4 })
      .legTo('R', [-11, 7, -36], { foot: [0, -0.2, 1], pole: [0, 0, 1] })
      .legTo('L', [11, 7, -36], { foot: [0, -0.2, 1], pole: [0, 0, 1] });
  const target = WHEEL_Y + Math.sqrt(58.4 * 58.4 - 18 * 18);
  let lo = 60;
  let hi = 150;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (build(m).j('shoulderR')[1] > target) lo = m;
    else hi = m;
  }
  const f = build((lo + hi) / 2);
  wheel(f, f.j('shoulderR')[2] + 18);
  return f;
}
const varStandingStart = pose(standingFig(), 'From the feet: legs straight, hips high in a pike, hands on the wheel on the floor.', undefined, [WHEEL]);
// Rolled out from the feet: on the toes, body in one line about 12° above the floor from the ankles, arms reaching
// forward to the wheel.
function standingOut(): Figure {
  const th = 12 * DEG;
  const ankleY = 14;
  const f = figure({ pelvis: [0, ankleY + 86 * Math.sin(th), -36 + 86 * Math.cos(th)], pitch: 90 - 12 })
    .spine({ flex: [2, 0, 2] })
    .head({ flex: -10 })
    .shoulder('both', { protract: 6, elevate: 4 });
  for (const s of sides) f.legTo(s, [sg(s) * 11, ankleY, -36], { foot: [0, -0.62, 0.78], pole: [0, -1, 0.2] });
  wheel(f);
  return f;
}
const varStandingEnd = pose(standingOut(), 'From the feet, rolled out: on the toes, body straight and low, arms reaching forward to the wheel.', undefined, [WHEEL]);

export default (): Record<string, Pose> => ({
  start,
  end,
  'back-sagging-wrong': sagWrong,
  'back-sagging-right': sagRight,
  'hips-piking-wrong': pikeWrong,
  'hips-piking-right': pikeRight,
  'var-standing-start': varStandingStart,
  'var-standing-end': varStandingEnd,
});
