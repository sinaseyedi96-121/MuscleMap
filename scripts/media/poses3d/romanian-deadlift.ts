import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure, type LegSpec, type V3 } from '../fk3d';

/*
 * Romanian deadlift, overhand grip, hands just outside the legs, feet hip-width. Medium plates (the bar never
 * touches the floor; smaller plates keep the legs visible from the side).
 *
 * Every pose is built from: trunk lean (whole-body pitch), spine and head angles, and a fixed knee bend. The shin
 * angle is then solved so the centre of mass of lifter (75 kg, Winter's fractions) plus bar (40 kg) sits over the
 * middle of the foot, and the straight arms swing until the bar touches the front of the legs (`gap` cm in front of
 * the thigh or shin surface; a large gap for the bar-drifting fault).
 */
const DEG = Math.PI / 180;
const MIDFOOT = 6;
const ANKLE_X = 11;
const GRIP = 24;
const BODY = 75;
const BAR_KG = 40;
const ARM = 58.3; // shoulder to wrist, elbows straight (upper arm 33 + forearm 26, a hair of bend)

interface Setup {
  /** Trunk lean (degrees forward from upright). */
  pitch: number;
  spine?: [number, number, number];
  head?: number;
  /** Knee bend (degrees). */
  knee: number;
  gap?: number;
  /** Single-leg version: stand on the right leg, left leg straight back in line with the torso, dumbbells. */
  single?: boolean;
  /** Single leg: the free (left) leg. Default: straight back in line with the torso. */
  free?: LegSpec;
}

/** Hip position from the ankle for a shin angle `s` (forward lean, degrees) and knee bend `k`. */
function hipFrom(s: number, k: number, ankleZ = 0): [number, number] {
  const kn: [number, number] = [7 + 43 * Math.cos(s * DEG), ankleZ + 43 * Math.sin(s * DEG)];
  return [kn[0] + 44 * Math.cos((s - k) * DEG), kn[1] + 44 * Math.sin((s - k) * DEG)];
}

/** z of the front surface of the right leg at height y (thigh 16 cm, shank 11.5 cm thick). */
function legFront(f: Figure, y: number): number {
  const hip = f.j('hipR');
  const knee = f.j('kneeR');
  const ankle = f.j('ankleR');
  const [top, bot, hw] = y >= knee[1] ? [hip, knee, 8] : [knee, ankle, 5.75];
  const t = Math.max(0, Math.min(1, (y - bot[1]) / (top[1] - bot[1] || 1)));
  const z = bot[2] + t * (top[2] - bot[2]);
  const c = Math.abs(top[1] - bot[1]) / Math.hypot(top[1] - bot[1], top[2] - bot[2]);
  return z + hw / Math.max(c, 0.3);
}

function build(s: Setup, shin: number): Figure {
  const ankleR: V3 = [s.single ? -7 : -ANKLE_X, 7, 0];
  const [hy, hz] = hipFrom(shin, s.knee);
  const f = figure({ pelvis: [0, hy, hz], pitch: s.pitch })
    .spine({ flex: s.spine ?? [0, 0, 0] })
    .head({ flex: s.head ?? 0 })
    .shoulder('both', { protract: s.single ? 6 : -4 });
  f.legTo('R', ankleR, { foot: 'flat', pole: [-0.1, 0, 1] });
  if (s.single) f.leg('L', s.free ?? { flex: 0, knee: 3, ankle: 15, abd: 2 });
  else f.legTo('L', [ANKLE_X, 7, 0], { foot: 'flat', pole: [0.1, 0, 1] });
  // Straight arms: swing them (angle a from straight down, + forward) until the bar meets the legs.
  const sh = f.j('shoulderR');
  const wristAt = (a: number): V3 => [0, sh[1] - ARM * Math.cos(a * DEG), sh[2] + ARM * Math.sin(a * DEG)];
  let lo = -45;
  let hi = 60;
  if (s.single) lo = hi = 0;
  else
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2;
      const w = wristAt(m);
      if (w[2] - 3 < legFront(f, w[1] - 3.5) + (s.gap ?? 1.5)) lo = m;
      else hi = m;
    }
  const w = wristAt((lo + hi) / 2);
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const shs = f.j(`shoulder${side}`);
    f.armTo(side, [sgn * (s.single ? 22 : GRIP), w[1], w[2]], { pole: [sgn * 0.3, 0.2, -1], hand: [0, -1, 0.05] });
    void shs;
  }
  // Barbell: overhand, palms toward the legs. Dumbbells (handles front to back): palms facing in.
  f.palm('both', s.single ? 'in' : 'pronated');
  return f;
}

const barAt = (f: Figure): V3 => {
  const j = f.joints();
  return [0, (j.wristR[1] + j.handR[1]) / 2, (j.wristR[2] + j.handR[2]) / 2];
};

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
  let z = BAR_KG * barAt(f)[2];
  for (const [w, p] of parts) {
    m += w * BODY;
    z += w * BODY * p;
  }
  return z / m;
}

/** Shin angle that balances the lifter (centre of mass over mid-foot). */
function solve(s: Setup): Figure {
  let lo = -15;
  let hi = 30;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (comZ(build(s, m)) > MIDFOOT) hi = m;
    else lo = m;
  }
  return build(s, (lo + hi) / 2);
}

const bar = (): Prop => ({ type: 'barbell', at: { mid: ['wristR', 'handR', 'wristL', 'handL'] }, plates: 'medium' });
const pose = (f: Figure, note: string, marks?: Mark[]): Pose => f.pose('side', { note, props: [bar()], marks });

const STAND: Setup = { pitch: 2, spine: [0, 0, 0], head: 0, knee: 6 };
const BOTTOM: Setup = { pitch: 66, spine: [-4, -2, 0], head: -22, knee: 20 };
const startF = solve(STAND);
const endF = solve(BOTTOM);
const start = pose(startF, 'Standing tall, bar in front of the thighs, knees unlocked.');
const end = pose(endF, 'Bottom: hips pushed back, back flat, knees softly bent, bar just below the knees, close to the legs.');

// Rounded back: the spine bends to reach lower, the hips stay higher, the bar sinks to mid-shin.
const roundWrong = pose(solve({ pitch: 56, spine: [22, 22, 20], head: 0, knee: 14 }), 'Bottom: back rounded to reach the bar lower.');
const roundRight = pose(endF, 'Bottom: back flat, hips pushed back, bar just below the knees.');

// Bar drifting away from the legs.
const awayWrong = pose(solve({ ...BOTTOM, gap: 16 }), 'Bottom: bar hanging well in front of the legs.', [
  { type: 'arrow', from: { mid: ['wristR', 'handR'], dz: -14 }, to: { mid: ['wristR', 'handR'], dz: -2 } },
]);
const awayRight = pose(endF, 'Bottom: bar sliding down close to the legs.');

// ---- single leg: on the right leg, left leg back in line with the torso, dumbbells under the shoulders.
const dumbbells = (): Prop[] => (['R', 'L'] as const).map((sd) => ({ type: 'dumbbell', at: { mid: [`wrist${sd}`, `hand${sd}`] }, axis: [0, 0, 1] }) as Prop);
const varSingleStart = solve({ pitch: 3, head: 0, knee: 8, single: true, free: { flex: 4, knee: 45, ankle: 15, abd: 2 } }).pose('side', {
  note: 'Single leg, start: standing tall on the right leg, left foot just off the floor, dumbbells at the sides.',
  props: dumbbells(),
});
const singleF = solve({ pitch: 80, spine: [-3, -2, 0], head: -30, knee: 18, single: true });
const varSingle = singleF.pose('side', {
  note: 'Single leg, bottom: standing on the right leg with a soft knee, left leg straight back in line with the torso, dumbbells hanging under the shoulders.',
  props: dumbbells(),
});

export default (): Record<string, Pose> => ({
  start,
  end,
  'rounded-back-wrong': roundWrong,
  'rounded-back-right': roundRight,
  'bar-away-wrong': awayWrong,
  'bar-away-right': awayRight,
  'var-single-leg-start': varSingleStart,
  'var-single-leg-end': varSingle,
});
