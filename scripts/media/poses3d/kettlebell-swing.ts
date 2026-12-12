import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, norm3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Two-hand kettlebell swing, feet a little wider than hip-width, toes slightly out. Backswing: hips pushed back, flat
 * back, arms straight, the bell high between the thighs behind the knees. Top: standing tall in a straight line,
 * arms straight out at about chest height. The bell hangs in line with the arms (it is swinging).
 *
 * Every pose has a trunk lean (pitch), spine / head angles, a knee bend and an arm placement; the shin angle is
 * solved so the centre of mass of lifter (75 kg) and bell (16 kg) is over the middle of the foot.
 */
const DEG = Math.PI / 180;
const MIDFOOT = 6;
const BODY = 75;
const KB_KG = 16;
const ANKLE_X = 16;
const TOE_OUT = 12;
const ARM = 58.8;

type Arms =
  /** Backswing: wrists between the thighs, `above` cm above the knees. */
  | { kind: 'between'; above: number; one?: boolean }
  /** In front: straight arms raised to `elev` degrees from hanging (relative to the world vertical). */
  | { kind: 'front'; elev: number; one?: boolean };

interface Setup {
  pitch: number;
  spine?: [number, number, number];
  head?: number;
  knee: number;
  arms: Arms;
  shrug?: number;
}

function hipFrom(s: number, k: number): [number, number] {
  const drop = 87 - Math.sqrt(87 * 87 - (ANKLE_X - 9) ** 2);
  return [7 + 43 * Math.cos(s * DEG) + 44 * Math.cos((s - k) * DEG) - drop, 43 * Math.sin(s * DEG) + 44 * Math.sin((s - k) * DEG)];
}

function build(s: Setup, shin: number): Figure {
  const [hy, hz] = hipFrom(shin, s.knee);
  const f = figure({ pelvis: [0, hy, hz], pitch: s.pitch })
    .spine({ flex: s.spine ?? [0, 0, 0] })
    .head({ flex: s.head ?? 0 })
    .shoulder('both', { elevate: s.shrug ?? 0, protract: 4 });
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const toe: V3 = [sgn * Math.sin(TOE_OUT * DEG), 0, Math.cos(TOE_OUT * DEG)];
    f.legTo(side, [sgn * ANKLE_X, 7, 0], { foot: 'flat', toeOut: TOE_OUT, pole: toe });
  }
  const a = s.arms;
  const j0 = f.joints();
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const sh = j0[`shoulder${side}`];
    if (a.kind === 'between' && a.one && side === 'L') {
      // One-hand backswing: the free arm hangs.
      f.arm('L', { elev: 55, plane: 80, elbow: 15 });
    } else if (a.kind === 'between') {
      const wx = a.one ? -1.5 : sgn * 3.5;
      const dx = Math.abs(sh[0] - wx);
      // Wrist height: `above` cm above the knees, but no lower than straight arms allow.
      const wy = Math.max(j0.kneeR[1] + a.above, sh[1] - Math.sqrt(ARM * ARM - dx * dx) + 0.5);
      const dy = sh[1] - wy;
      const wz = sh[2] - Math.sqrt(Math.max(0, ARM * ARM - dx * dx - dy * dy));
      f.armTo(side, [wx, wy, wz], { pole: [sgn * 0.3, 0.3, -1], hand: [0, -1, -0.6] });
    } else if (a.one && side === 'L') {
      f.arm('L', { elev: 10, plane: 20, elbow: 12 });
    } else {
      const wx = a.one ? -6 : sgn * 3.5;
      const dx = Math.abs(sh[0] - wx);
      const r = Math.sqrt(ARM * ARM - dx * dx);
      f.armTo(side, [wx, sh[1] - r * Math.cos(a.elev * DEG), sh[2] + r * Math.sin(a.elev * DEG)], { pole: [sgn * 0.3, -1, 0], hand: [0, -0.3, 1] });
    }
  }
  // Overhand on the handle: palms toward the body at the top (down), toward the rear in the backswing. A free left
  // arm hangs with the palm in.
  f.palm('both', 'pronated');
  if (a.one) f.palm('L', 'in');
  return f;
}

/** Handle: between the palms (two hands) or in the right palm. */
function handle(f: Figure, one = false): V3 {
  const j = f.joints();
  if (one) return [(j.wristR[0] + j.handR[0]) / 2, (j.wristR[1] + j.handR[1]) / 2, (j.wristR[2] + j.handR[2]) / 2];
  const m = (k: 0 | 1 | 2) => (j.wristR[k] + j.handR[k] + j.wristL[k] + j.handL[k]) / 4;
  return [m(0), m(1), m(2)];
}
/** The bell hangs on, in line with the arms. */
function bellDir(f: Figure): V3 {
  const j = f.joints();
  return norm3(sub3(j.wristR, j.shoulderR));
}

function comZ(f: Figure, s: Setup): number {
  const j = f.joints();
  const mid = (a: V3, b: V3, t = 0.5) => a[2] + (b[2] - a[2]) * t;
  const parts: [number, number][] = [
    [0.081, j.head[2]],
    [0.497, mid(j.pelvis, j.neck)],
  ];
  for (const k of ['R', 'L'] as const) {
    parts.push(
      [0.028, mid(j[`shoulder${k}`], j[`elbow${k}`], 0.436)],
      [0.016, mid(j[`elbow${k}`], j[`wrist${k}`], 0.43)],
      [0.006, j[`hand${k}`][2]],
      [0.1, mid(j[`hip${k}`], j[`knee${k}`], 0.433)],
      [0.0465, mid(j[`knee${k}`], j[`ankle${k}`], 0.433)],
      [0.0145, mid(j[`ankle${k}`], j[`toe${k}`])],
    );
  }
  const bell = handle(f, !!s.arms.one)[2] + bellDir(f)[2] * 12;
  let m = KB_KG;
  let z = KB_KG * bell;
  for (const [w, p] of parts) {
    m += w * BODY;
    z += w * BODY * p;
  }
  return z / m;
}

function solve(s: Setup): Figure {
  let lo = -20;
  let hi = 35;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (comZ(build(s, m), s) > MIDFOOT) hi = m;
    else lo = m;
  }
  return build(s, (lo + hi) / 2);
}

const pose = (f: Figure, s: Setup, view: Pose['view'], note: string, marks?: Mark[]): Pose => {
  const one = !!s.arms.one;
  const kb: Prop = { type: 'kettlebell', at: handle(f, one), down: bellDir(f) };
  return f.pose(view, { note, props: [kb], marks });
};

const BACK: Setup = { pitch: 58, spine: [-3, -2, 0], head: -22, knee: 25, arms: { kind: 'between', above: 26 } };
const TOP: Setup = { pitch: 0, spine: [0, 0, 0], head: 0, knee: 2, arms: { kind: 'front', elev: 85 } };
const startF = solve(BACK);
const endF = solve(TOP);
const start = pose(startF, BACK, 'side', 'Backswing: hips pushed back, flat back, knees softly bent, the bell high between the thighs.');
const end = pose(endF, TOP, 'side', 'Top: standing tall in a straight line, glutes squeezed, arms straight out at about chest height.');

const ROUND: Setup = { pitch: 50, spine: [20, 22, 18], head: 14, knee: 25, arms: { kind: 'between', above: -4 } };
const roundWrong = pose(solve(ROUND), ROUND, 'side', 'Backswing: back rounded, head down, the bell low between the knees.');
const roundRight = pose(startF, BACK, 'side', 'Backswing: flat back, chest up, the bell high between the thighs.');

const LEAN: Setup = { pitch: -12, spine: [-10, -6, 0], head: 8, knee: 2, arms: { kind: 'front', elev: 85 } };
const leanWrong = pose(solve(LEAN), LEAN, 'side', 'Top: shoulders behind the hips, torso leaning back about 15°, lower back arched.');
const leanRight = pose(endF, TOP, 'side', 'Top: standing straight, ribs down, glutes squeezed.');

const ARMSUP: Setup = { pitch: 20, spine: [0, 0, 0], head: -16, knee: 12, arms: { kind: 'front', elev: 118 }, shrug: 14 };
const armsWrong = pose(solve(ARMSUP), ARMSUP, 'side', 'Top: hips still bent, shoulders shrugged, arms lifting the bell to eye height.');
const armsRight = pose(endF, TOP, 'side', 'Top: hips fully straight, arms relaxed, bell at chest height.');

// ---- variations. The two style cards loop top -> backswing (same phase, and the still shows the backswing where the
// styles differ); the one-hand card loops backswing -> top like the two-hand (main) animation it sits beside.
const varHingeTop = pose(endF, TOP, 'side', 'Top: standing tall, arms straight out at chest height.');
const varHinge = pose(startF, BACK, 'side', 'Hinge style, backswing: hips pushed far back, knees only softly bent, flat back.');
const SQUAT: Setup = { pitch: 35, spine: [-4, -2, 0], head: -12, knee: 80, arms: { kind: 'between', above: 8 } };
const varSquat = pose(solve(SQUAT), SQUAT, 'side', 'Squat style, backswing: knees bent about 80°, hips lower, torso more upright.');
const ONE: Setup = { ...TOP, arms: { kind: 'front', elev: 85, one: true } };
const ONE_BACK: Setup = { ...BACK, arms: { kind: 'between', above: 26, one: true } };
const varOneStart = pose(solve(ONE_BACK), ONE_BACK, 'three-quarter', 'One hand, backswing: the bell in the right hand between the thighs, left arm hanging.');
const varOne = pose(solve(ONE), ONE, 'three-quarter', 'One hand, top: only the right hand holds the bell at chest height, left arm relaxed at the side.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'rounded-back-wrong': roundWrong,
  'rounded-back-right': roundRight,
  'leaning-back-wrong': leanWrong,
  'leaning-back-right': leanRight,
  'lifting-with-arms-wrong': armsWrong,
  'lifting-with-arms-right': armsRight,
  'var-hinge-swing-start': varHingeTop,
  'var-hinge-swing-end': varHinge,
  'var-squat-swing-start': varHingeTop,
  'var-squat-swing-end': varSquat,
  'var-one-hand-start': varOneStart,
  'var-one-hand-end': varOne,
});
