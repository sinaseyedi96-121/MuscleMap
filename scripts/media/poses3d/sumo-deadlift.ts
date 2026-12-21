import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add3, dist3, figure, mul3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Sumo deadlift. Ankles 38 cm from the middle, toes out about 38°, knees over the toes, hands inside the knees
 * (wrists 17 cm from the middle), bar over the middle of the foot, large plates (bar on the floor at y = 22.5). As in
 * the conventional deadlift, every pose is placed by its shoulders: the arms hang straight from them to the bar.
 */
const BAR_Z = 5;
const BAR_FLOOR = 22.5;
const DEG = Math.PI / 180;

interface Setup {
  pitch: number;
  spine?: [number, number, number];
  head?: number;
  /** Bar centre height and fore-aft position. */
  bar: [number, number];
  /** Shoulders this far in front of the bar (z). */
  lead: number;
  stance?: number;
  toeOut?: number;
  grip?: number;
  protract?: number;
  knees?: 'in';
}

function place(s: Setup): Figure {
  const stance = s.stance ?? 38;
  const toeOut = s.toeOut ?? 38;
  const grip = s.grip ?? 17;
  const reach = 58.6;
  const make = (p: V3) =>
    figure({ pelvis: p, pitch: s.pitch })
      .spine({ flex: s.spine ?? [-2, 0, 0] })
      .head({ flex: s.head ?? 0 })
      .shoulder('both', { protract: s.protract ?? 0 });
  // Wrist 6.75 cm above the bar centre (the bar sits in the fingers); shoulder height from a straight arm.
  const wristL: V3 = [grip, s.bar[0] + 6.75, s.bar[1]];
  const probe = make([0, 0, 0]);
  const shL0 = probe.j('shoulderL');
  const shZ = s.bar[1] + s.lead;
  const flat = dist3([shL0[0], 0, shZ], [wristL[0], 0, wristL[2]]);
  const shY = wristL[1] + Math.sqrt(reach * reach - flat * flat);
  const f = make(sub3([0, shY, shZ], mul3(add3(probe.j('shoulderR'), shL0), 0.5)));
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const toe: V3 = [sgn * Math.sin(toeOut * DEG), 0, Math.cos(toeOut * DEG)];
    f.legTo(side, [sgn * stance, 7, 0], { foot: 'flat', toeOut, pole: s.knees === 'in' ? [-sgn * 0.12, 0, 1] : toe });
    f.armTo(side, [sgn * grip, wristL[1], wristL[2]], { pole: [sgn * 0.3, 0, -1] });
  }
  return f.palm('both', 'back');
}

const BAR: Prop = { type: 'barbell', at: { mid: ['wristR', 'handR', 'wristL', 'handL'], dy: -3 }, plates: 'large' };
const pose = (s: Setup, view: Pose['view'], note: string, marks?: Mark[]): Pose => place(s).pose(view, { note, props: [BAR], marks });

const START: Setup = { pitch: 38, head: -12, bar: [BAR_FLOOR, BAR_Z], lead: 4 };
const MID: Setup = { pitch: 24, head: -8, bar: [46, BAR_Z + 1], lead: 3 };
const END: Setup = { pitch: 1, spine: [0, 0, 0], bar: [74, 10], lead: -9, protract: -6 };

const start = pose(START, 'front', 'Start: feet wide, toes turned out, knees over the toes, hands inside the knees, chest up.');
const mid = pose(MID, 'front', 'Bar passing the knees: knees still pushed out over the toes.');
const end = pose(END, 'front', 'Lockout: standing tall with the feet still wide, hips and knees straight.');

const caveWrong = pose({ ...START, knees: 'in' }, 'front', 'Start of the pull with the knees dropping inward, inside the feet.');
const caveRight = pose(START, 'front', 'Start of the pull with the knees pushed out over the toes.');
const roundWrong = pose({ ...START, pitch: 14, spine: [24, 20, 12], head: 4, lead: 7 }, 'side', 'Start: lower back rounded, chest dropped.');
const roundRight = pose(START, 'side', 'Start: neutral spine, chest up.');
const hipsWrong = pose({ ...START, pitch: 70, head: -20, bar: [27, BAR_Z + 1], lead: 6 }, 'side', 'Bar just off the floor: hips already high, legs nearly straight, torso close to level.');
const hipsRight = pose({ ...START, pitch: 36, bar: [27, BAR_Z + 1] }, 'side', 'Bar just off the floor: hips and shoulders rising together, torso angle unchanged.');

// Semi-sumo: feet only a little wider than the hands.
const SEMI = { stance: 25, toeOut: 25, grip: 15 };
const semiStart = pose({ ...START, pitch: 49, head: -14, ...SEMI }, 'front', 'Semi-sumo, start: feet a little wider than the shoulders, hands just inside the knees.');
const semiMid = pose({ ...MID, pitch: 33, ...SEMI }, 'front', 'Semi-sumo, bar passing the knees.');
const semiEnd = pose({ ...END, bar: [77, 10.5], ...SEMI }, 'front', 'Semi-sumo, lockout.');

export default (): Record<string, Pose> => ({
  start,
  mid,
  end,
  'knees-caving-wrong': caveWrong,
  'knees-caving-right': caveRight,
  'rounded-back-wrong': roundWrong,
  'rounded-back-right': roundRight,
  'hips-shooting-up-wrong': hipsWrong,
  'hips-shooting-up-right': hipsRight,
  'var-semi-sumo-start': semiStart,
  'var-semi-sumo-mid': semiMid,
  'var-semi-sumo-end': semiEnd,
});
