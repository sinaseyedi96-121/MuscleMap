import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, madd3, type Figure, type V3 } from '../fk3d';

/*
 * Barbell good morning. The bar rests on the upper back as in a high-bar squat (8 cm behind the spine line at the base
 * of the neck, 1 cm below it), hands gripping it just outside the shoulders, elbows down. Feet hip-width, knees with a
 * soft fixed bend. Every pose is given a trunk lean (whole-body pitch), spine and head angles and a knee bend; the shin
 * angle is solved so the centre of mass of lifter (75 kg) plus a light bar (30 kg) is over the middle of the foot.
 */
const DEG = Math.PI / 180;
const MIDFOOT = 6;
const BODY = 75;
const BAR_KG = 30;
const GRIP = 40;

interface Setup {
  pitch: number;
  spine?: [number, number, number];
  head?: number;
  knee: number;
  stance?: number;
  toeOut?: number;
}

function barOf(f: Figure): V3 {
  const c = f.frame('chest');
  return madd3(madd3(c.o, c.y, -1), c.z, -8);
}

/** Hip (y, z) from the ankle for a shin angle `s` (forward, degrees) and knee bend `k`, in the leg's own plane. */
function hipFrom(s: number, k: number, drop: number): [number, number] {
  const kn: [number, number] = [7 + 43 * Math.cos(s * DEG), 43 * Math.sin(s * DEG)];
  return [kn[0] + 44 * Math.cos((s - k) * DEG) - drop, kn[1] + 44 * Math.sin((s - k) * DEG)];
}

function build(s: Setup, shin: number): Figure {
  const stance = s.stance ?? 11;
  const toeOut = s.toeOut ?? 8;
  // A wide stance spreads the legs, which lowers the hips (leg plane tilted out).
  const spread = Math.max(0, stance - 9);
  const legLen = 87;
  const drop = legLen - Math.sqrt(legLen * legLen - spread * spread);
  const [hy, hz] = hipFrom(shin, s.knee, drop);
  const f = figure({ pelvis: [0, hy, hz], pitch: s.pitch })
    .spine({ flex: s.spine ?? [0, 0, 0] })
    .head({ flex: s.head ?? 0 })
    .shoulder('both', { protract: -8 });
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const toe: V3 = [sgn * Math.sin(toeOut * DEG), 0, Math.cos(toeOut * DEG)];
    f.legTo(side, [sgn * stance, 7, 0], { foot: 'flat', toeOut, pole: toe });
  }
  const bar = barOf(f);
  const c = f.frame('chest');
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    f.armTo(side, add3(madd3(madd3(bar, c.y, -4), c.z, -1), [sgn * GRIP - bar[0], 0, 0]), {
      pole: add3([sgn * 0.3, 0, 0], madd3([0, 0, 0], c.y, -1)),
      hand: c.y,
    });
  }
  f.palm('both', c.z); // overhand grip on the bar behind the neck: palms face the front of the trunk
  return f;
}

function comZ(f: Figure): number {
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
  let m = BAR_KG;
  let z = BAR_KG * barOf(f)[2];
  for (const [w, p] of parts) {
    m += w * BODY;
    z += w * BODY * p;
  }
  return z / m;
}

function solve(s: Setup): Figure {
  let lo = -20;
  let hi = 30;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (comZ(build(s, m)) > MIDFOOT) hi = m;
    else lo = m;
  }
  return build(s, (lo + hi) / 2);
}

const bar = (): Prop => ({ type: 'barbell', at: { mid: ['wristR', 'handR', 'wristL', 'handL'] }, plates: 'medium' });
const pose = (f: Figure, view: Pose['view'], note: string, marks?: Mark[]): Pose => f.pose(view, { note, props: [bar()], marks });

const STAND: Setup = { pitch: 1, spine: [0, 0, 0], head: 0, knee: 15 };
const BOTTOM: Setup = { pitch: 74, spine: [-4, -3, 0], head: -16, knee: 15 };
const startF = solve(STAND);
const endF = solve(BOTTOM);
const start = pose(startF, 'side', 'Standing tall, knees softly bent, bar on the upper back, hands beside the shoulders.');
const end = pose(endF, 'side', 'Bottom: hinged at the hips with a flat back, torso about 18° above horizontal, knees at the same slight bend, hips behind the heels.');

const roundWrong = pose(solve({ pitch: 60, spine: [20, 24, 22], head: 10, knee: 15 }), 'side', 'Bottom: upper and lower back rounded, head dropped toward the knees.');
const roundRight = pose(endF, 'side', 'Bottom: back flat, chest long.');

/** Knee angle arc, labelled with the inside angle. */
const kneeArc = (label: string): Mark[] => [{ type: 'angle', at: 'kneeR', a: 'hipR', b: 'ankleR', label }];
const lockedWrong = pose(solve({ pitch: 62, spine: [18, 14, 6], head: -6, knee: -4 }), 'side', 'Bottom: knees pushed fully straight, lower back rounding to reach depth.', kneeArc('180°'));
const lockedRight = pose(endF, 'side', 'Bottom: soft, fixed knee bend, back flat.', kneeArc('165°'));

// ---- variations (each a looping rep: standing -> bottom)
const varBentStart = pose(startF, 'side', 'Standing tall before the bent-knee good morning.');
const varBent = pose(solve({ ...BOTTOM, knee: 36 }), 'side', 'Knees bent more, bottom: knees bent about 35°, hips lower and further back.');
const varHipStart = pose(startF, 'front', 'Feet hip-width, standing: bar on the upper back.');
const varHip = pose(endF, 'front', 'Feet hip-width, bottom: hinged forward, knees softly bent.');
const varWideStart = pose(solve({ ...STAND, stance: 28, toeOut: 25 }), 'front', 'Wide stance, standing: feet about 1.5-2 times shoulder width, toes out.');
const varWide = pose(solve({ ...BOTTOM, stance: 28, toeOut: 25 }), 'front', 'Wide stance, bottom: feet about 1.5-2 times shoulder width, toes out.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'rounded-back-wrong': roundWrong,
  'rounded-back-right': roundRight,
  'knees-locked-wrong': lockedWrong,
  'knees-locked-right': lockedRight,
  'var-bent-knees-start': varBentStart,
  'var-bent-knees-end': varBent,
  'var-hip-width-start': varHipStart,
  'var-hip-width-end': varHip,
  'var-wide-stance-start': varWideStart,
  'var-wide-stance-end': varWide,
});
