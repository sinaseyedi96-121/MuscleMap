import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, norm3, type Figure, type V3 } from '../fk3d';

/*
 * Bulgarian split squat, a dumbbell in each hand at the sides. The right leg is in front (the near leg in the side
 * view), foot flat, ankle at z = 0 (z = 15 for the long stride). The left foot rests laces-down on a flat bench
 * behind (pad top 44 cm, front edge 72 cm behind the front ankle), toes pointing back. At the bottom the front shin
 * angle is solved so the front thigh is about level and the back knee comes close to the floor.
 */
const DEG = Math.PI / 180;
const BENCH: Prop[] = [
  { type: 'pad', from: [0, 40, -128], to: [0, 40, -72], thickness: 8, width: 28 },
  { type: 'frame', from: [0, 36, -118], to: [0, 0, -118], width: 3 },
  { type: 'frame', from: [0, 36, -82], to: [0, 0, -82], width: 3 },
];
const BACK_ANKLE: V3 = [9, 50, -80];
const BACK_FOOT: V3 = norm3([0, -0.2, -1]);

interface Setup {
  hip: [number, number] | 'bottom';
  kneeY?: number;
  pitch?: number;
  spine?: [number, number, number];
  head?: number;
  frontZ?: number;
  /** Front heel lifted: ankle this high, toe on the floor. */
  heel?: number;
  frontKnee?: 'in';
}

function frontAnkle(s: Setup): V3 {
  return [-10, s.heel ?? 7, s.frontZ ?? 0];
}

function build(s: Setup, hip: [number, number]): Figure {
  const f = figure({ pelvis: [0, hip[0], hip[1]], pitch: s.pitch ?? 8 })
    .spine({ flex: s.spine ?? [0, 0, 0] })
    .head({ flex: s.head ?? -6 })
    .arm('both', { elev: 5, plane: 10, elbow: 6 });
  const fa = frontAnkle(s);
  let foot: V3 | 'flat' = 'flat';
  if (s.heel) {
    const dy = 2.5 - fa[1];
    foot = [0.1, dy, Math.sqrt(19.5 * 19.5 - dy * dy - 0.01)];
  }
  f.legTo('R', fa, { foot, toeOut: 6, pole: s.frontKnee === 'in' ? [0.45, 0, 1] : [-0.08, 0, 1] });
  f.legTo('L', BACK_ANKLE, { foot: BACK_FOOT, pole: [0.05, -1, 0.2] });
  // Dumbbells at the sides, handles front to back: neutral grip, palms facing the thighs.
  f.palm('both', 'in');
  return f;
}

/** Bottom: front thigh about level, front shin angle solved for the back knee height. */
function bottom(s: Setup): Figure {
  const fa = frontAnkle(s);
  const hipFor = (shin: number): [number, number] => {
    const ky = fa[1] + 43 * Math.cos(shin * DEG);
    const kz = fa[2] + 43 * Math.sin(shin * DEG);
    return [ky + 2, kz - 44];
  };
  let lo = -5;
  let hi = 40;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    let ky: number;
    try {
      ky = build(s, hipFor(m)).j('kneeL')[1];
    } catch {
      ky = Infinity;
    }
    // A more forward front shin moves the hips away from the bench: the back knee drops less.
    if (ky > (s.kneeY ?? 16)) hi = m;
    else lo = m;
  }
  return build(s, hipFor((lo + hi) / 2));
}

const solve = (s: Setup): Figure => (s.hip === 'bottom' ? bottom(s) : build(s, s.hip));
const dumbbells = (): Prop[] => (['R', 'L'] as const).map((sd) => ({ type: 'dumbbell', at: { mid: [`wrist${sd}`, `hand${sd}`] }, axis: [0, 0, 1] }) as Prop);
const pose = (f: Figure, view: Pose['view'], note: string, marks?: Mark[]): Pose => f.pose(view, { note, props: [...BENCH, ...dumbbells()], marks });

const TOP: Setup = { hip: [88, -14], pitch: 3, head: 0 };
const BOTTOM: Setup = { hip: 'bottom', kneeY: 16 };
const endF = solve(BOTTOM);
const start = pose(solve(TOP), 'side', 'Top: standing tall on the front (near) leg, back foot on the bench, dumbbells at the sides.');
const end = pose(endF, 'side', 'Bottom: front thigh about level, back knee close to the floor, torso slightly forward.');

const caveWrong = pose(solve({ ...BOTTOM, frontKnee: 'in' }), 'front', 'Bottom: front knee collapsing inward past the foot.', [
  { type: 'arrow', from: { joint: 'kneeR', dx: -22 }, to: { joint: 'kneeR', dx: -7 } },
]);
const caveRight = pose(endF, 'front', 'Bottom: front knee in line with the toes.');

const heelWrong = pose(solve({ ...BOTTOM, hip: [50, -12], heel: 15, frontZ: -4 }), 'side', 'Bottom: front heel off the floor, weight on the ball of the foot, knee pushed forward.');
const heelRight = pose(endF, 'side', 'Bottom: whole front foot flat, weight through mid-foot and heel.');

// ---- variations (each a looping rep: top -> bottom)
const SHORT = { frontZ: -6, pitch: 2, head: -2 };
const varShortStart = pose(solve({ hip: [88, -18], ...SHORT }), 'side', 'Short stride, top: front foot closer to the bench, torso upright.');
const varShort = pose(solve({ hip: 'bottom', kneeY: 16, ...SHORT }), 'side', 'Short stride, bottom: torso upright, front knee travels forward over the toes.');
const varLongStart = pose(solve({ hip: [86, -6], frontZ: 16, pitch: 22, head: -10 }), 'side', 'Long stride, top: front foot farther from the bench, torso inclined forward.');
const varLong = pose(
  solve({ hip: 'bottom', kneeY: 16, frontZ: 16, pitch: 36, head: -16 }),
  'side',
  'Long stride, bottom: front foot farther from the bench, torso leaning forward about 35°, front shin more vertical.',
);

export default (): Record<string, Pose> => ({
  start,
  end,
  'knee-caving-wrong': caveWrong,
  'knee-caving-right': caveRight,
  'front-heel-lifting-wrong': heelWrong,
  'front-heel-lifting-right': heelRight,
  'var-short-upright-start': varShortStart,
  'var-short-upright-end': varShort,
  'var-long-lean-start': varLongStart,
  'var-long-lean-end': varLong,
});
