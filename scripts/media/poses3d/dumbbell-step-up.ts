import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, norm3, type Figure, type LegSpec, type V3 } from '../fk3d';

/*
 * Dumbbell step-up onto a box 42 cm high (50 cm for the high-box variation), dumbbells hanging at the sides. The
 * box's near edge is 22 cm in front of the left (floor) ankle. The right foot goes flat on the box, its ankle 14 cm
 * past the edge; at the top both feet are on the box. Hips are placed directly; legs by IK.
 */
const EDGE_Z = 22;
const boxOf = (h: number): Prop => ({ type: 'box', at: [0, 0, EDGE_Z + 25], size: [64, h, 50] });

interface Setup {
  /** Pelvis (y, z). */
  hip: [number, number];
  box?: number;
  pitch?: number;
  spine?: [number, number, number];
  head?: number;
  /** Left foot: on the floor at z = 0 (default), 'box' beside the right foot, or a free leg (FK). */
  left?: 'floor' | 'box' | LegSpec;
  /** Left heel lifted on the floor (pushing off): ankle height. */
  leftHeel?: number;
  rightKnee?: 'in';
  /** Only the ball of the right foot on the box edge, heel hanging off. */
  toesOnly?: boolean;
}

function build(s: Setup): Figure {
  const h = s.box ?? 42;
  const f = figure({ pelvis: [0, s.hip[0], s.hip[1]], pitch: s.pitch ?? 4 })
    .spine({ flex: s.spine ?? [0, 0, 0] })
    .head({ flex: s.head ?? -4 })
    .arm('both', { elev: 5, plane: 10, elbow: 6 });
  const pole: V3 = s.rightKnee === 'in' ? [0.5, 0, 1] : [-0.08, 0, 1];
  if (s.toesOnly) {
    // Ball of the foot on the edge, heel hanging off past it and a little raised (weight on the toes).
    const toe: V3 = [-10, h + 2.5, EDGE_Z + 5];
    const ankle: V3 = [-10, h + 9, EDGE_Z + 5 - Math.sqrt(19.5 * 19.5 - 6.5 * 6.5)];
    f.legTo('R', ankle, { foot: norm3([toe[0] - ankle[0], toe[1] - ankle[1], toe[2] - ankle[2]]), pole });
  } else {
    f.legTo('R', [-10, h + 7, EDGE_Z + 14], { foot: 'flat', toeOut: 5, pole });
  }
  const left = s.left ?? 'floor';
  if (left === 'floor') {
    if (s.leftHeel) {
      const toeZ = 15;
      const dy = 2.5 - s.leftHeel;
      const ankle: V3 = [10, s.leftHeel, toeZ - Math.sqrt(19.5 * 19.5 - dy * dy)];
      f.legTo('L', ankle, { foot: norm3([0, dy, toeZ - ankle[2]]), pole: [0, 0, 1] });
    } else f.legTo('L', [10, 7, 0], { foot: 'flat', toeOut: 5 });
  } else if (left === 'box') f.legTo('L', [10, h + 7, EDGE_Z + 14], { foot: 'flat', toeOut: 5 });
  else f.leg('L', left);
  // Dumbbells at the sides, handles front to back: palms facing the thighs.
  f.palm('both', 'in');
  return f;
}

const dumbbells = (): Prop[] => (['R', 'L'] as const).map((sd) => ({ type: 'dumbbell', at: { mid: [`wrist${sd}`, `hand${sd}`] }, axis: [0, 0, 1] }) as Prop);
const pose = (f: Figure, s: Setup, view: Pose['view'], note: string, marks?: Mark[]): Pose =>
  f.pose(view, { note, props: [boxOf(s.box ?? 42), ...dumbbells()], marks });

const START: Setup = { hip: [92, -3], pitch: 12, head: -10 };
const END: Setup = { hip: [42 + 93.85, EDGE_Z + 14], pitch: 1, head: 0, left: 'box' };
const startF = build(START);
const start = pose(startF, START, 'side', 'Start: right foot flat on a box just below knee height, left foot on the floor, torso leaning slightly forward.');
const end = pose(build(END), END, 'side', 'Top: standing tall on the box, left foot beside the right, dumbbells at the sides.');

// Knee caving, front view, mid-step (left foot just off the floor).
const MID: Setup = { hip: [110, 6], pitch: 10, head: -8, left: { flex: -8, knee: 30, ankle: 20 } };
const caveWrong = pose(build({ ...MID, rightKnee: 'in' }), MID, 'front', 'Mid-step: right knee collapsed inward, well inside the right foot.', [
  { type: 'arrow', from: { joint: 'kneeR', dx: -22 }, to: { joint: 'kneeR', dx: -7 } },
]);
const caveRight = pose(build(MID), MID, 'front', 'Mid-step: right knee tracking over the right toes.');

// Only the toes on the box edge, knee pushed far forward.
const TOES: Setup = { ...START, hip: [93, 4], pitch: 10, toesOnly: true };
const heelWrong = pose(build(TOES), TOES, 'side', 'Start: only the ball of the right foot on the box edge, heel hanging off, knee pushed far forward.');
const heelRight = pose(startF, START, 'side', 'Start: whole right foot on the box.');

// ---- variations. Each loops top (standing on the box) -> bottom, so the still (the end keyframe) shows what the
// variation changes: box height or torso angle at the start of the step.
const topOn = (box: number): Setup => ({ hip: [box + 93.85, EDGE_Z + 14], box, pitch: 1, head: 0, left: 'box' });
const LOW: Setup = { hip: [93, -1], box: 28, pitch: 8, head: -8 };
const varLowTop = pose(build(topOn(28)), topOn(28), 'side', 'Lower box (about mid-shin), top: standing tall on the box.');
const varLow = pose(build(LOW), LOW, 'side', 'Lower box (about mid-shin), start: right knee bent only about 60°.');
const varHighTop = pose(build(topOn(50)), topOn(50), 'side', 'High box (about knee height), top: standing tall on the box.');
const HIGH: Setup = { hip: [86, -6], box: 50, pitch: 14, head: -12, leftHeel: 10 };
const varHigh = pose(build(HIGH), HIGH, 'side', 'High box (about knee height), start: right thigh above level, hip bent more than 90°.');
const UPRIGHT: Setup = { hip: [92, -5], pitch: 2, head: -2 };
const varUprightTop = pose(build(END), END, 'side', 'Upright torso, top: standing tall on the box.');
const varUpright = pose(build(UPRIGHT), UPRIGHT, 'side', 'Upright torso, start: chest tall over the hips, right foot flat on the box.');
const varLeanTop = pose(build(END), END, 'side', 'Forward lean, top: standing tall on the box.');
const LEAN: Setup = { hip: [90, 4], pitch: 30, head: -16 };
const varLean = pose(build(LEAN), LEAN, 'side', 'Forward lean, start: torso leaning about 30° forward, chest over the right knee.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'knee-caving-wrong': caveWrong,
  'knee-caving-right': caveRight,
  'heel-lifting-wrong': heelWrong,
  'heel-lifting-right': heelRight,
  'var-low-box-start': varLowTop,
  'var-low-box-end': varLow,
  'var-high-box-start': varHighTop,
  'var-high-box-end': varHigh,
  'var-upright-start': varUprightTop,
  'var-upright-end': varUpright,
  'var-forward-lean-start': varLeanTop,
  'var-forward-lean-end': varLean,
});
