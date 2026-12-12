import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure, type V3 } from '../fk3d';

/*
 * Cable pull-through. The lifter faces away from a cable column (pulley at its lowest position, 14 cm up, 90 cm
 * behind the ankles), holding a rope with both hands between the thighs, arms straight; the cable runs back between
 * the legs. Feet a little wider than hip-width, toes slightly out.
 *
 * Each pose has a trunk lean (pitch), spine / head angles, a knee bend and a wrist height; the straight arms hang
 * between the thighs. The shin angle is solved so the centre of mass sits a little in front of mid-foot (z = 9): the
 * lifter leans into the cable's backward pull.
 */
const DEG = Math.PI / 180;
const BALANCE_Z = 9;
const ARM = 58.8;
const PULLEY: V3 = [0, 14, -90];
const COLUMN: Prop[] = [
  { type: 'frame', from: [0, 0, -98], to: [0, 205, -98], width: 7 },
  { type: 'frame', from: [-28, 0, -105], to: [28, 0, -105], width: 5 },
  { type: 'frame', from: [0, 205, -98], to: [0, 205, -85], width: 5 },
  { type: 'stack', at: [0, 2, -115], h: 70 },
  { type: 'frame', from: [0, 14, -98], to: [0, 14, -91], width: 3 },
];

interface Setup {
  pitch: number;
  spine?: [number, number, number];
  head?: number;
  knee: number;
  /** Wrist height above the knees (cm). */
  above: number;
  stance?: number;
  toeOut?: number;
}

function hipFrom(s: number, k: number, stance: number): [number, number] {
  const drop = 87 - Math.sqrt(87 * 87 - (stance - 9) ** 2);
  return [7 + 43 * Math.cos(s * DEG) + 44 * Math.cos((s - k) * DEG) - drop, 43 * Math.sin(s * DEG) + 44 * Math.sin((s - k) * DEG)];
}

function build(s: Setup, shin: number): Figure {
  const stance = s.stance ?? 15;
  const toeOut = s.toeOut ?? 12;
  const [hy, hz] = hipFrom(shin, s.knee, stance);
  const f = figure({ pelvis: [0, hy, hz], pitch: s.pitch })
    .spine({ flex: s.spine ?? [0, 0, 0] })
    .head({ flex: s.head ?? 0 })
    .shoulder('both', { protract: 4 });
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const toe: V3 = [sgn * Math.sin(toeOut * DEG), 0, Math.cos(toeOut * DEG)];
    f.legTo(side, [sgn * stance, 7, 0], { foot: 'flat', toeOut, pole: toe });
  }
  const j0 = f.joints();
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const sh = j0[`shoulder${side}`];
    const dx = Math.abs(sh[0]) - 3.5;
    const wy = Math.max(j0.kneeR[1] + s.above, sh[1] - Math.sqrt(ARM * ARM - dx * dx) + 0.5);
    const dy = sh[1] - wy;
    const back = Math.sqrt(Math.max(0, ARM * ARM - dx * dx - dy * dy));
    // Standing: arms hang a little forward of the shoulders (in front of the crotch); hinged: swung back between the legs.
    const wz = s.pitch < 15 ? sh[2] + back : sh[2] - back;
    f.armTo(side, [sgn * 3.5, wy, wz], { pole: s.pitch < 15 ? [sgn * 0.3, 0, -1] : [sgn * 0.3, 0.3, -1], hand: [0, -1, -0.5] });
  }
  // Rope ends in both hands: neutral grip, palms facing each other.
  f.palm('both', 'in');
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
  let z = 0;
  for (const [w, p] of parts) z += w * p;
  return z;
}

function solve(s: Setup): Figure {
  let lo = -25;
  let hi = 35;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (comZ(build(s, m)) > BALANCE_Z) hi = m;
    else lo = m;
  }
  return build(s, (lo + hi) / 2);
}

const pose = (f: Figure, view: Pose['view'], note: string, marks?: Mark[]): Pose =>
  f.pose(view, {
    note,
    props: [...COLUMN, { type: 'cable', from: { mid: ['wristR', 'handR', 'wristL', 'handL'] }, to: PULLEY, handle: 'rope' }],
    marks,
  });

const STAND: Setup = { pitch: 2, spine: [0, 0, 0], head: 0, knee: 6, above: 30 };
const BOTTOM: Setup = { pitch: 45, spine: [-3, -2, 0], head: -18, knee: 18, above: 24 };
const startF = solve(STAND);
const endF = solve(BOTTOM);
const start = pose(startF, 'side', 'Standing tall facing away from a low pulley, arms straight, the rope between the thighs.');
const end = pose(endF, 'side', 'Bottom: hips pushed back, flat back, torso about 45° above horizontal, knees softly bent, hands pulled back between the thighs.');

const ROUND: Setup = { pitch: 36, spine: [22, 24, 20], head: 14, knee: 16, above: 4 };
const roundWrong = pose(solve(ROUND), 'side', 'Bottom: back rounded, head and shoulders dropped, hips not pushed back.');
const roundRight = pose(endF, 'side', 'Bottom: flat back, hips pushed back.');

const LEAN: Setup = { pitch: -13, spine: [-10, -6, 0], head: 8, knee: 4, above: 30 };
const leanWrong = pose(solve(LEAN), 'side', 'Top: hips pushed past straight, torso leaning back about 15°, lower back arched.');
const leanRight = pose(startF, 'side', 'Top: standing tall in a straight line, glutes squeezed.');

// ---- variations (each a looping rep: standing -> bottom)
const varKneeStart = pose(startF, 'side', 'Standing tall before the more-knee-bend rep.');
const varKnee = pose(solve({ pitch: 40, spine: [-3, -2, 0], head: -14, knee: 45, above: 18 }), 'side', 'More knee bend, bottom: knees bent about 45°, hips lower, torso a little more upright.');
const varHipStart = pose(startF, 'front', 'Feet hip-width, standing: rope between the thighs.');
const varHip = pose(endF, 'front', 'Feet hip-width, bottom: hands pulled back between the knees.');
const varWideStart = pose(solve({ ...STAND, stance: 27, toeOut: 30 }), 'front', 'Wide stance, standing: feet about 1.5 times shoulder width, toes out.');
const varWide = pose(solve({ ...BOTTOM, stance: 27, toeOut: 30 }), 'front', 'Wide stance, bottom: feet about 1.5 times shoulder width, toes out about 30°.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'rounded-back-wrong': roundWrong,
  'rounded-back-right': roundRight,
  'leaning-back-wrong': leanWrong,
  'leaning-back-right': leanRight,
  'var-more-knee-bend-start': varKneeStart,
  'var-more-knee-bend-end': varKnee,
  'var-hip-width-start': varHipStart,
  'var-hip-width-end': varHip,
  'var-wide-stance-start': varWideStart,
  'var-wide-stance-end': varWide,
});
