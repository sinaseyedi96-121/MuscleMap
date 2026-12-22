import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, madd3, type Figure, type V3 } from '../fk3d';

/*
 * Standing calf raise machine. The balls of the feet stand on the back edge of a 12 cm block (block from z = −4 to
 * z = 32), heels hanging off behind it, feet hip-width. The foot pivots on its front point (the mannequin has no toe
 * joint): toe points fixed at y = 14.5, z = 19. Knees straight but soft; the body leans a few degrees forward so it
 * stays over the balls of the feet. The shoulder pads rest on top of the shoulders, on a lever from the machine column
 * behind; the hands hold the pad handles.
 */
const DEG = Math.PI / 180;
const TOE_Y = 14.5;
const TOE_Z = 19;
const FOOT_X = 10;

interface Setup {
  /** Foot angle above flat (degrees); negative = heels below the block's top. */
  foot: number;
  knee?: number;
  /** Knees pushed back past straight (fault). */
  locked?: boolean;
  /** Toes turned out (+) or in (−), degrees. */
  toes?: number;
  pitch?: number;
  spine?: [number, number, number];
  head?: number;
  /** Hip bend (slumped fault): the pelvis moves back. */
  hipBend?: number;
}

/**
 * Ankle and foot direction (ankle → toe: forward and down by the foot angle, turned out about the vertical). The ankle
 * is always where it is with the feet straight (toes out 8°), so feet that start hip-width stay hip-width through the
 * raise: turning the toes in or out turns the foot (and leg) about the ankle, and the balls of the feet move a little
 * along the block edge instead of the heels or toes drawing together.
 */
function ankleAt(s: Setup, sgn: number): { ankle: V3; foot: V3 } {
  const flat = Math.atan2(4, 19) / DEG;
  const a = (flat + s.foot) * DEG;
  const dir = (deg: number): V3 => {
    const t = deg * DEG;
    return [sgn * Math.sin(t) * Math.cos(a), -Math.sin(a), Math.cos(t) * Math.cos(a)];
  };
  const straight = dir(8);
  // Toes in: ankles 2 cm wider (still about hip-width), so the big toes meet instead of overlapping.
  const x = (s.toes ?? 8) < 0 ? FOOT_X + 2 : FOOT_X;
  const toe: V3 = [sgn * x + straight[0] * 19.5, TOE_Y, TOE_Z];
  return { ankle: madd3(toe, straight, -19.5), foot: dir(s.toes ?? 8) };
}

function build(s: Setup): Figure {
  const knee = s.knee ?? 7;
  const a = ankleAt(s, -1);
  // Shin leaning 3° forward, knee bend `knee`; the hip goes over (or behind) it.
  const shin = 3 * DEG;
  const kn: V3 = [0, a.ankle[1] + 43 * Math.cos(shin), a.ankle[2] + 43 * Math.sin(shin)];
  const thigh = (3 - (s.locked ? -9 : knee) - (s.hipBend ?? 0) * 0.35) * DEG;
  const hip: V3 = [0, kn[1] + 44 * Math.cos(thigh), kn[2] + 44 * Math.sin(thigh)];
  // Keep the leg within reach (the hips sit 9 cm out from the middle, the ankles a little further).
  const dx = a.ankle[0] + 9;
  const dz = hip[2] - a.ankle[2];
  const maxY = Math.sqrt(86.7 * 86.7 - dx * dx - dz * dz);
  if (hip[1] - a.ankle[1] > maxY) hip[1] = a.ankle[1] + maxY;
  const f = figure({ pelvis: hip, pitch: (s.pitch ?? 3) + (s.hipBend ?? 0) })
    .spine({ flex: s.spine ?? [0, 0, 0] })
    .head({ flex: s.head ?? 0 })
    .shoulder('both', { elevate: 4 });
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const { ankle, foot } = ankleAt(s, sgn);
    const t = (s.toes ?? 8) * DEG;
    const pole: V3 = s.locked ? [0, 0, -1] : [sgn * Math.sin(t), 0, Math.cos(t)];
    f.legTo(side, ankle, { foot, pole });
  }
  const j0 = f.joints();
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const sh = j0[`shoulder${side}`];
    f.armTo(side, [sgn * 25, sh[1] + 3, sh[2] + 11], { pole: [sgn * 0.3, -1, 0.1], hand: [0, 1, 0.3] });
  }
  // Handles in front of the shoulder pads: palms facing in.
  f.palm('both', 'in');
  return f;
}

function machine(f: Figure): Prop[] {
  const j = f.joints();
  const props: Prop[] = [
    { type: 'box', at: [0, 0, 14], size: [64, 12, 36] },
    { type: 'frame', from: [0, 0, -50], to: [0, 172, -50], width: 7 },
    { type: 'frame', from: [-30, 0, -54], to: [30, 0, -54], width: 5 },
    { type: 'stack', at: [0, 0, -64], h: 80 },
  ];
  const tops: V3[] = (['R', 'L'] as const).map((s) => madd3(j[`shoulder${s}`], [0, 1, 0], 9));
  for (const t of tops) props.push({ type: 'roller', at: t, axis: [0, 0, 1], r: 5.5, length: 24 });
  const mid: V3 = [0, tops[0][1] + 2, tops[0][2] - 12];
  props.push({ type: 'frame', from: add3(tops[0], [0, 0, -12]), to: add3(tops[1], [0, 0, -12]), width: 4 });
  props.push({ type: 'frame', from: mid, to: [0, 150, -50], width: 5 });
  return props;
}

export const pose = (s: Setup, view: Pose['view'], note: string, marks?: Mark[]): Pose => {
  const f = build(s);
  return f.pose(view, { note, props: machine(f), marks });
};

const START: Setup = { foot: -18 };
const END: Setup = { foot: 32 };
const start = pose(START, 'side', 'Bottom: balls of the feet on the block edge, heels lowered below it, standing tall under the pads.');
const endF = build(END);
const end = endF.pose('side', { note: 'Top: up on the balls of the feet as high as possible, knees straight but soft.', props: machine(endF) });

const arc = (label: string): Mark[] => [{ type: 'angle', at: 'kneeR', a: 'hipR', b: 'ankleR', label }];
const lockWrong = pose({ foot: 10, locked: true }, 'side', 'Knees pushed back past straight into a hard lock.', arc('locked'));
const lockRight = pose({ foot: 10 }, 'side', 'Knees straight but soft.', arc('soft'));

const slumpWrong = pose({ foot: 10, hipBend: 10, spine: [8, 14, 14], head: 14 }, 'side', 'Upper back rounded, head forward, hips bent under the pads.');
const slumpRight = pose({ foot: 10 }, 'side', 'Standing tall and braced, body in a straight line from shoulders to ankles.');

// Seen from the front: from above the shoulders and pads hide the feet.
const toeLabel = (text: string): Mark[] => [{ type: 'label', at: { mid: ['toeR', 'toeL'], dy: -12 }, text, anchor: 'middle' }];
// Each loops heels down -> top.
const varOutStart = pose({ ...START, toes: 38 }, 'front', 'Heels lowered, feet turned out about 35-40°.', toeLabel('toes out'));
const varInStart = pose({ ...START, toes: -28 }, 'front', 'Heels lowered, feet turned in about 30°.', toeLabel('toes in'));
const varOut = pose({ ...END, toes: 38 }, 'front', 'Top of the raise: feet turned out about 35-40°.', toeLabel('toes out'));
const varIn = pose({ ...END, toes: -28 }, 'front', 'Top of the raise: feet turned in about 30°.', toeLabel('toes in'));

/** The top of the standing raise (used by the seated calf raise's knees-straight variation). */
export const standingEnd = (): Pose => end;

export default (): Record<string, Pose> => ({
  start,
  end,
  'knees-locked-back-wrong': lockWrong,
  'knees-locked-back-right': lockRight,
  'slumped-back-wrong': slumpWrong,
  'slumped-back-right': slumpRight,
  'var-toes-out-start': varOutStart,
  'var-toes-out-end': varOut,
  'var-toes-in-start': varInStart,
  'var-toes-in-end': varIn,
});
