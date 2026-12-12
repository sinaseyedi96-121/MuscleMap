import type { Pose, Prop } from '../../../src/schema/pose';
import { add3, dist3, figure, mul3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Conventional deadlift. Feet about hip-width (ankles 13 cm from the middle), toes out ~10°, bar over the middle of
 * the foot (z = 5; ankles at z = 0), overhand grip just outside the legs (wrists 24 cm from the middle), large plates
 * (bar on the floor at y = 22.5). Every pose is placed by its shoulders: the arms hang straight from them to the bar.
 * Start: bar on the floor, shins near the bar, flat back, chest up, shoulders just in front of the bar, hips between
 * knees and shoulders. Mid: bar at the knees, touching the legs. End: standing tall, hips and knees straight.
 */
const BAR_Z = 5;
const BAR_FLOOR = 22.5;
const GRIP = 24;

interface Setup {
  pitch: number;
  spine?: [number, number, number];
  head?: number;
  /** Bar centre height and fore-aft position. */
  bar: [number, number];
  /** Shoulders this far in front of the bar (z). */
  lead?: number;
  stance?: number;
  toeOut?: number;
  grip?: number;
  protract?: number;
  /** Arm length shoulder → wrist (58.6 = straight but not locked). */
  reach?: number;
}

function place(s: Setup): Figure {
  const stance = s.stance ?? 13;
  const toeOut = s.toeOut ?? 10;
  const grip = s.grip ?? GRIP;
  const reach = s.reach ?? 58.6;
  const make = (p: V3) =>
    figure({ pelvis: p, pitch: s.pitch })
      .spine({ flex: s.spine ?? [0, 0, 0] })
      .head({ flex: s.head ?? 0 })
      .shoulder('both', { protract: s.protract ?? 0 });
  // Wrist 6.75 cm above the bar centre (the bar sits in the middle of the fingers); shoulder height from a straight arm.
  const wristL: V3 = [grip, s.bar[0] + 6.75, s.bar[1]];
  const probe = make([0, 0, 0]);
  const shL0 = probe.j('shoulderL');
  const shZ = s.bar[1] + (s.lead ?? 0);
  const flat = dist3([shL0[0], 0, shZ], [wristL[0], 0, wristL[2]]);
  const shY = wristL[1] + Math.sqrt(reach * reach - flat * flat);
  const shMid = mul3(add3(probe.j('shoulderR'), shL0), 0.5);
  const f = make(sub3([0, shY, shZ], shMid));
  const DEG = Math.PI / 180;
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const toe: V3 = [sgn * Math.sin(toeOut * DEG), 0, Math.cos(toeOut * DEG)];
    f.legTo(side, [sgn * stance, 7, 0], { foot: 'flat', toeOut, pole: toe });
    f.armTo(side, [sgn * grip, wristL[1], wristL[2]], { pole: [sgn * 0.3, 0, -1] });
  }
  return f;
}

const BAR: Prop = { type: 'barbell', at: { mid: ['wristR', 'handR', 'wristL', 'handL'], dy: -3 }, plates: 'large' };
/** Overhand grip, arms hanging: palms facing back toward the legs. */
const pose = (f: Figure, view: Pose['view'], note: string): Pose => f.palm('both', 'back').pose(view, { note, props: [BAR] });

const START: Setup = { pitch: 66, spine: [-2, 0, 0], head: -14, bar: [BAR_FLOOR, BAR_Z], lead: 5, protract: 4 };
const MID: Setup = { pitch: 46, spine: [-2, 0, 0], head: -10, bar: [50, BAR_Z + 1], lead: 4 };
const END: Setup = { pitch: 1, spine: [0, 0, 0], head: 0, bar: [79.3, 11], lead: -10, protract: -6 };

const startF = place(START);
const midF = place(MID);
const endF = place(END);

const start = pose(startF, 'side', 'Start: bar over the middle of the foot, shins near the bar, flat back, chest up, shoulders just in front of the bar.');
const mid = pose(midF, 'side', 'Bar passing the knees, touching the legs; hips and shoulders rising together.');
const end = pose(endF, 'side', 'Lockout: standing tall, hips and knees straight, glutes squeezed, shoulders over the bar.');

const roundWrong = pose(place({ ...START, pitch: 32, spine: [26, 20, 12], head: 6, lead: 8 }), 'side', 'Start: lower back rounded, bar on the floor.');
const roundRight = pose(startF, 'side', 'Start: neutral spine, chest up, bar over the middle of the foot, shoulders just in front of the bar.');

const awayWrong = pose(place({ ...MID, pitch: 50, bar: [50, BAR_Z + 12], lead: 3 }), 'side', 'Bar at knee height, about a hand’s width in front of the legs.');
const awayRight = pose(midF, 'side', 'Bar at knee height, touching the legs, over the middle of the foot.');

const leanWrong = pose(place({ pitch: -4, spine: [-12, -9, -2], head: 6, bar: [76.3, 16], lead: -24, protract: -8 }), 'side', 'Lockout with the hips pushed forward and the upper body leaning back, lower back arched.');
const leanRight = pose(endF, 'side', 'Lockout standing tall: hips and knees straight, ribs down.');

// Sumo: a full rep from the front, where the wide stance and the hands inside the knees show.
const SUMO = { stance: 38, toeOut: 38, grip: 17 };
const varSumoStart = pose(
  place({ pitch: 38, spine: [-2, 0, 0], head: -12, bar: [BAR_FLOOR, BAR_Z], lead: 4, ...SUMO }),
  'front',
  'Sumo, start: feet very wide, toes turned out, hands inside the knees, torso more upright.',
);
const varSumoMid = pose(place({ pitch: 24, spine: [-2, 0, 0], head: -8, bar: [46, BAR_Z + 1], lead: 3, ...SUMO }), 'front', 'Sumo, bar passing the knees: knees pushed out over the toes, torso upright.');
const varSumoEnd = pose(place({ pitch: 1, head: 0, bar: [74, 10], lead: -9, protract: -6, ...SUMO }), 'front', 'Sumo, lockout: standing tall with the feet still wide, hips and knees straight.');

export default (): Record<string, Pose> => ({
  start,
  mid,
  end,
  'rounded-back-wrong': roundWrong,
  'rounded-back-right': roundRight,
  'bar-away-wrong': awayWrong,
  'bar-away-right': awayRight,
  'leaning-back-at-top-wrong': leanWrong,
  'leaning-back-at-top-right': leanRight,
  'var-sumo-start': varSumoStart,
  'var-sumo-mid': varSumoMid,
  'var-sumo-end': varSumoEnd,
});
