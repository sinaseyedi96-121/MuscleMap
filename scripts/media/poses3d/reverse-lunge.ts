import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, norm3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Reverse lunge, a dumbbell in each hand at the sides (neutral grip). The right foot is the working foot: flat, ankle
 * at the origin, through the whole rep (the near leg in the side view). The left foot starts beside it, steps back
 * (mid: foot in the air, hips half way down) and lands on its toes 82 cm behind, heel up. At the bottom the front shin
 * angle is solved so the front thigh is level and the back knee is a few centimetres above the floor.
 */
const DEG = Math.PI / 180;

interface Setup {
  /** Hip (pelvis) position [y, z], or 'bottom' to solve it (front thigh level, back knee at `kneeY`). */
  hip: [number, number] | 'bottom';
  kneeY?: number;
  pitch?: number;
  spine?: [number, number, number];
  head?: number;
  /** Left foot: flat beside the right one, or on its toe at [y, z] with the foot `footDeg` from the floor. */
  back: 'beside' | { toe: [number, number]; footDeg: number };
  frontKnee?: 'in';
  /** Front heel lifted: ankle this high, toe on the floor. */
  heel?: number;
}

function build(s: Setup, hip: [number, number]): Figure {
  const f = figure({ pelvis: [0, hip[0], hip[1]], pitch: s.pitch ?? 3 })
    .spine({ flex: s.spine ?? [0, 0, 0] })
    .head({ flex: s.head ?? 0 })
    .arm('both', { elev: 6, plane: 10, elbow: 6 });
  let foot: V3 | 'flat' = 'flat';
  if (s.heel) foot = [0.1, 2.5 - s.heel, Math.sqrt(19.5 ** 2 - (2.5 - s.heel) ** 2)];
  f.legTo('R', [-10, s.heel ?? 7, 0], { foot, toeOut: 6, pole: s.frontKnee === 'in' ? [0.45, 0, 1] : [-0.08, 0, 1] });
  if (s.back === 'beside') f.legTo('L', [10, 7, 0], { foot: 'flat', toeOut: 6, pole: [0.08, 0, 1] });
  else {
    const d = s.back.footDeg * DEG;
    const toe: V3 = [10, s.back.toe[0], s.back.toe[1]];
    const ankle: V3 = [10, toe[1] + 19.5 * Math.sin(d), toe[2] - 19.5 * Math.cos(d)];
    f.legTo('L', ankle, { foot: norm3(sub3(toe, ankle)), pole: [0.05, -1, 0.35] });
  }
  if ((s.pitch ?? 0) > 10) {
    // Leaning forward: the arms still hang straight down from the shoulders.
    for (const side of ['R', 'L'] as const) {
      const sh = f.j(`shoulder${side}`);
      f.armTo(side, [sh[0] * 1.3, sh[1] - 58, sh[2] + 1], { pole: [Math.sign(sh[0]) * 0.3, 0, -1] });
    }
  }
  return f.palm('both', 'in');
}

function bottom(s: Setup): Figure {
  const ay = s.heel ?? 7;
  const hipFor = (shin: number): [number, number] => [ay + 43 * Math.cos(shin * DEG), 43 * Math.sin(shin * DEG) - 44];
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
    if (ky > (s.kneeY ?? 11)) hi = m;
    else lo = m;
  }
  return build(s, hipFor((lo + hi) / 2));
}

const DBS = (['R', 'L'] as const).map((sd) => ({ type: 'dumbbell', at: { mid: [`wrist${sd}`, `hand${sd}`] }, axis: [0, 0, 1] }) as Prop);
export const pose = (s: Setup, view: Pose['view'], note: string, marks?: Mark[]): Pose => (s.hip === 'bottom' ? bottom(s) : build(s, s.hip)).pose(view, { note, props: DBS, marks });

const LAND = { toe: [2.5, -82] as [number, number], footDeg: 52 };
const START: Setup = { hip: [93.3, 0], pitch: 1, back: 'beside' };
const MID: Setup = { hip: [79, -20], pitch: 4, back: { toe: [7, -58], footDeg: 50 } };
const END: Setup = { hip: 'bottom', back: LAND };

const start = pose(START, 'side', 'Start: standing tall, feet hip-width, a dumbbell in each hand.');
const mid = pose(MID, 'side', 'Stepping back: the left foot travels behind, the right foot stays flat.');
const end = pose(END, 'side', 'Bottom: front thigh about level, back knee just above the floor.');

const heelWrong = pose({ hip: 'bottom', heel: 15, pitch: 1, back: { toe: [2.5, -62], footDeg: 58 } }, 'side', 'Bottom after a short step: front heel off the floor, weight on the toes.');
const heelRight = pose(END, 'side', 'Bottom after a long enough step: whole front foot flat.');
const caveWrong = pose({ ...END, frontKnee: 'in' }, 'front', 'Bottom: front knee collapsing inward past the foot.', [{ type: 'arrow', from: { joint: 'kneeR', dx: -22 }, to: { joint: 'kneeR', dx: -7 } }]);
const caveRight = pose(END, 'front', 'Bottom: front knee in line with the toes.');
const roundWrong = pose({ ...END, pitch: 16, spine: [18, 18, 12], head: 8 }, 'side', 'Bottom: chest dropped and back rounded.');
const roundRight = pose(END, 'side', 'Bottom: torso braced, spine neutral.');

const leanMid = pose({ ...MID, pitch: 20, head: -10 }, 'side', 'Leaning forward, stepping back.');
const leanEnd = pose({ ...END, pitch: 32, head: -18 }, 'side', 'Leaning forward about 30°, bottom: straight back, chest over the front thigh.');

export default (): Record<string, Pose> => ({
  start,
  mid,
  end,
  'front-heel-lifting-wrong': heelWrong,
  'front-heel-lifting-right': heelRight,
  'knee-caving-wrong': caveWrong,
  'knee-caving-right': caveRight,
  'chest-dropping-wrong': roundWrong,
  'chest-dropping-right': roundRight,
  'var-forward-lean-start': start,
  'var-forward-lean-mid': leanMid,
  'var-forward-lean-end': leanEnd,
});
