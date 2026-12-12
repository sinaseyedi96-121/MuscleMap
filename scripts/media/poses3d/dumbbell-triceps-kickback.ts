import type { Pose, Prop } from '../../../src/schema/pose';
import { cross3, figure, norm3, sub3, type Figure } from '../fk3d';

/*
 * One-arm dumbbell triceps kickback, supported on a flat bench (pad top y = 44, running along z under the lifter).
 * Left knee and left hand on the bench, right foot on the floor beside it, back flat and about parallel to the floor,
 * facing +z (head toward +z). Right upper arm held in line with the torso, palm facing in. Start: elbow bent ~90°,
 * forearm hanging down. End: elbow straight, whole arm in line with the torso, dumbbell beside the hip.
 */
const BENCH: Prop[] = [
  { type: 'pad', from: [10, 40, -62], to: [10, 40, 58], thickness: 8, width: 28 },
  { type: 'frame', from: [10, 36, -48], to: [10, 0, -48], width: 3 },
  { type: 'frame', from: [10, 36, 44], to: [10, 0, 44], width: 3 },
];
const KNEE_PAD_Y = 44;

interface Opt {
  /** Right upper arm: degrees behind the torso line (+, toward the ceiling) or below it (−, toward the floor). */
  arm: number;
  elbow: number;
  flex?: [number, number, number];
  shoulders?: { elevate?: number; protract?: number };
  head?: number;
}
function lifter(o: Opt): Figure {
  const f = figure({ pelvis: [0, 88, -18], pitch: 80 })
    .spine({ flex: o.flex ?? [-2, -3, 3] })
    .head({ flex: o.head ?? -10 })
    .shoulder('both', o.shoulders ?? { protract: -4 });
  // Right arm: elevation measured from "hanging along the torso toward the hips".
  f.arm('R', o.arm >= 0 ? { elev: o.arm + 4, plane: -90, elbow: o.elbow } : { elev: -o.arm, plane: 90, elbow: o.elbow });
  // Left knee and shin on the bench, right foot on the floor beside it.
  f.legTo('L', [10, KNEE_PAD_Y + 6, -42], { pole: [0, -1, 0.5], foot: [0, -0.2, -1] });
  f.legTo('R', [-24, 7, -36], { foot: 'flat', toeOut: 10, pole: [-0.2, 0.1, 1] });
  // Left hand on the bench under the shoulder, arm nearly straight.
  f.armTo('L', [16, KNEE_PAD_Y + 2, 40], { pole: [0.4, 0, -1], hand: [0, -0.3, 1] });
  // Right palm facing in (toward the body), left hand flat on the bench.
  f.palm('R', 'in').palm('L', 'down');
  return f;
}
/** Dumbbell in the right hand, palm facing in: handle perpendicular to the forearm in its plane of motion. */
const dbR = (f: Figure): Prop => ({ type: 'dumbbell', at: { mid: ['wristR', 'handR'] }, axis: norm3(cross3([1, 0, 0], norm3(sub3(f.j('handR'), f.j('elbowR'))))) });
const pose = (f: Figure, note: string, extra: Prop[] = []): Pose => f.pose('side', { note, props: [...BENCH, dbR(f), ...extra] });

const startF = lifter({ arm: 0, elbow: 76 });
const endF = lifter({ arm: 0, elbow: 3 });
const start = pose(startF, 'Start: left knee and hand on the bench, back flat, right upper arm in line with the torso, elbow bent, forearm hanging down.');
const end = pose(endF, 'End: right elbow straight, the whole arm in line with the torso, dumbbell beside the hip.');

const dropWrong = pose(lifter({ arm: -45, elbow: 70 }), 'Upper arm dropped to hang about 45° below the torso line, elbow bent, swinging the weight.');
const dropRight = pose(startF, 'Upper arm held in line with the torso, elbow bent about 90°, forearm vertical.');

const roundWrong = pose(lifter({ arm: 0, elbow: 76, flex: [8, 14, 16], shoulders: { elevate: 10, protract: 14 }, head: -6 }), 'Back rounded, shoulders hunched up over the bench.');
const roundRight = pose(startF, 'Back flat, chest long, shoulders down.');

const varRaisedStart = pose(lifter({ arm: 20, elbow: 76 }), 'Start with the upper arm raised about 20° above the torso line, elbow bent, forearm hanging.');
const varRaisedEnd = pose(lifter({ arm: 20, elbow: 3 }), 'End with the upper arm raised about 20° above the torso line, arm straight.');

// Standing, hinged ~30° above horizontal, upper arms along the torso, palms in.
const hinged = (elbow: number): Figure =>
  figure({ pelvis: [0, 86, -14], pitch: 58 })
    .spine({ flex: [-2, -3, 3] })
    .head({ flex: -14 })
    .shoulder('both', { protract: -4 })
    .arm('both', { elev: 6, plane: -90, elbow })
    .legTo('R', [-11, 7, 0], { foot: 'flat' })
    .legTo('L', [11, 7, 0], { foot: 'flat' })
    .palm('both', 'in');
const dbs = (f: Figure): Prop[] =>
  (['R', 'L'] as const).map((s) => ({ type: 'dumbbell', at: { mid: [`wrist${s}`, `hand${s}`] }, axis: norm3(cross3([1, 0, 0], norm3(sub3(f.j(`hand${s}`), f.j(`elbow${s}`))))) }) as Prop);
const hingedPose = (f: Figure, note: string): Pose => f.pose('side', { note, props: dbs(f) });
const varHingedStart = hingedPose(hinged(78), 'Both arms, standing: knees soft, hips hinged so the back is about 30° above horizontal, upper arms along the torso, elbows bent.');
const varHingedEnd = hingedPose(hinged(3), 'Both arms, standing: knees soft, hips hinged so the back is about 30° above horizontal, arms straightened back.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'upper-arm-dropping-wrong': dropWrong,
  'upper-arm-dropping-right': dropRight,
  'rounded-back-wrong': roundWrong,
  'rounded-back-right': roundRight,
  'var-standing-hinged-start': varHingedStart,
  'var-standing-hinged-end': varHingedEnd,
  'var-upper-arm-raised-start': varRaisedStart,
  'var-upper-arm-raised-end': varRaisedEnd,
});
