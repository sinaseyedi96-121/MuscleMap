import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, norm3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Walking lunge with a dumbbell in each hand at the sides (neutral grip). The right leg is in front (the near leg in
 * the side view): its foot flat, ankle at the origin. The left (back) foot pivots on its toes, planted 84 cm behind
 * (100 cm for the long step), heel up. Feet hip-width apart. At the bottom the front shin angle is solved so the front
 * thigh is level and the back knee is a few centimetres above the floor; the torso stays tall.
 */
const DEG = Math.PI / 180;
const FRONT: V3 = [-10, 7, 0];
const BACK_TOE_Z = -84;

interface Setup {
  /** Hip (pelvis) position, or 'bottom' to solve it (front thigh level, back knee at `kneeY`). */
  hip: [number, number] | 'bottom';
  kneeY?: number;
  pitch?: number;
  spine?: [number, number, number];
  head?: number;
  /** Back foot angle from the floor (degrees). */
  footDeg?: number;
  backToeZ?: number;
  frontKnee?: 'in';
}

function backAnkle(s: Setup): { ankle: V3; foot: V3 } {
  const d = (s.footDeg ?? 50) * DEG;
  const toe: V3 = [10, 2.5, s.backToeZ ?? BACK_TOE_Z];
  const ankle: V3 = [toe[0], toe[1] + 19.5 * Math.sin(d), toe[2] - 19.5 * Math.cos(d)];
  return { ankle, foot: norm3(sub3(toe, ankle)) };
}

function build(s: Setup, hip: [number, number]): Figure {
  const f = figure({ pelvis: [0, hip[0], hip[1]], pitch: s.pitch ?? 2 })
    .spine({ flex: s.spine ?? [0, 0, 0] })
    .head({ flex: s.head ?? 0 })
    .arm('both', { elev: 5, plane: 10, elbow: 6 });
  f.legTo('R', FRONT, { foot: 'flat', toeOut: 6, pole: s.frontKnee === 'in' ? [0.45, 0, 1] : [-0.08, 0, 1] });
  const b = backAnkle(s);
  f.legTo('L', b.ankle, { foot: b.foot, pole: [0.05, -1, 0.35] });
  // Dumbbells at the sides, handles front to back: palms facing the thighs.
  f.palm('both', 'in');
  return f;
}

/** Bottom: front shin angle with the front thigh level, then the shin angle that sets the back knee height. */
function bottom(s: Setup): Figure {
  const hipFor = (shin: number): [number, number] => {
    const ky = 7 + 43 * Math.cos(shin * DEG);
    const kz = 43 * Math.sin(shin * DEG);
    return [ky, kz - 44];
  };
  let lo = -5;
  let hi = 35;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    // A more forward front shin moves the hips away from the back foot, which straightens the back leg and lifts
    // its knee.
    let ky: number;
    try {
      ky = build(s, hipFor(m)).j('kneeL')[1];
    } catch {
      ky = Infinity; // back foot out of reach: hips too far forward
    }
    if (ky > (s.kneeY ?? 10)) hi = m;
    else lo = m;
  }
  return build(s, hipFor((lo + hi) / 2));
}

const solve = (s: Setup): Figure => (s.hip === 'bottom' ? bottom(s) : build(s, s.hip));

const dumbbells = (): Prop[] => (['R', 'L'] as const).map((sd) => ({ type: 'dumbbell', at: { mid: [`wrist${sd}`, `hand${sd}`] }, axis: [0, 0, 1] }) as Prop);
const pose = (f: Figure, view: Pose['view'], note: string, marks?: Mark[]): Pose => f.pose(view, { note, props: dumbbells(), marks });

const TOP: Setup = { hip: [80, -40], footDeg: 55 };
const BOTTOM: Setup = { hip: 'bottom', kneeY: 11, footDeg: 52 };
const endF = solve(BOTTOM);
const start = pose(solve(TOP), 'side', 'Top of the lunge: long step, front foot flat, back heel up, torso tall.');
const end = pose(endF, 'side', 'Bottom: front thigh about level, back knee just above the floor, torso tall.');

// Front knee caving, front view at the bottom.
const caveWrong = pose(solve({ ...BOTTOM, frontKnee: 'in' }), 'front', 'Bottom: front knee collapsing inward past the foot.', [
  { type: 'arrow', from: { joint: 'kneeR', dx: -22 }, to: { joint: 'kneeR', dx: -7 } },
]);
const caveRight = pose(endF, 'front', 'Bottom: front knee in line with the toes.');

// Back knee slamming into the floor.
const slamWrong = pose(solve({ ...BOTTOM, kneeY: 6, footDeg: 56 }), 'side', 'Bottom: back knee (far, left leg) dropped hard onto the floor.', [
  { type: 'arrow', from: { joint: 'kneeL', dy: 30 }, to: { joint: 'kneeL', dy: 13 } },
]);
const slamRight = pose(endF, 'side', 'Bottom: back knee lowered under control to just above the floor.');

// ---- variations (each a looping rep: top -> bottom)
const SHORT = { backToeZ: -70, pitch: 0, head: 0 };
const varShortStart = pose(solve({ hip: [82, -32], footDeg: 55, ...SHORT }), 'side', 'Short step, top: feet closer together, torso upright.');
const varShort = pose(solve({ hip: 'bottom', kneeY: 11, footDeg: 52, ...SHORT }), 'side', 'Short step, bottom: torso upright, front knee travels forward over the toes.');
const varLongStart = pose(solve({ hip: [74, -52], footDeg: 50, backToeZ: -100, pitch: 25, head: -14 }), 'side', 'Long step, top: feet far apart, torso inclined forward.');
const varLong = pose(
  solve({ hip: 'bottom', kneeY: 11, footDeg: 40, backToeZ: -100, pitch: 30, spine: [0, 0, 0], head: -18 }),
  'side',
  'Long step, bottom: torso leaning forward about 30°, front shin near vertical.',
);

export default (): Record<string, Pose> => ({
  start,
  end,
  'knee-caving-wrong': caveWrong,
  'knee-caving-right': caveRight,
  'back-knee-slamming-wrong': slamWrong,
  'back-knee-slamming-right': slamRight,
  'var-short-upright-start': varShortStart,
  'var-short-upright-end': varShort,
  'var-long-lean-start': varLongStart,
  'var-long-lean-end': varLong,
});
