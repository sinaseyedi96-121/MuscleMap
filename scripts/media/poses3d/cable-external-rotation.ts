import type { Pose, Prop } from '../../../src/schema/pose';
import { figure, madd3, norm3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Cable external rotation, right arm working. Main: standing side-on, tower on the figure's left with the pulley at
 * elbow height, elbow bent 90° at the side; the forearm swings from across the stomach out to the right.
 * Raised: facing the tower, upper arm out at shoulder height, forearm turning from pointing forward to pointing up.
 * Side-lying: on the left side, dumbbell in the top (right) hand, forearm lifted from in front of the stomach.
 */
const TOWER_X = 78;
const CAM = { yaw: 15, pitch: 34 };

function stander(twist = 0): Figure {
  return figure({ pelvis: [0, 92.6, -0.5], pitch: 2 })
    .spine({ flex: 2, twist })
    .head({ flex: -2 })
    .legTo('R', [-12, 7, 0], { foot: 'flat' })
    .legTo('L', [12, 7, 0], { foot: 'flat' });
}
/** Free arm hanging relaxed at the side. */
function freeArm(f: Figure): Figure {
  return f.arm('L', { elev: 9, plane: -10, elbow: 8 }).palm('L', 'in');
}
const tower = (x: number, z: number, pulley: V3): Prop[] => [
  { type: 'frame', from: [x, 0, z], to: [x, 212, z], width: 7 },
  { type: 'box', at: [x, 0, z], size: [30, 3, 30] },
  { type: 'frame', from: [x, pulley[1], z], to: pulley, width: 3 },
  { type: 'cable', from: { mid: ['wristR', 'handR'] }, to: pulley, handle: 'single' },
];

/** Forearm level, turned `out`° from straight ahead (− = across the stomach). `gap` moves the elbow away from the side. */
export function elbowIn(out: number, o: { gap?: number; twist?: number } = {}, view: Pose['view'], note: string, camera?: { yaw: number; pitch: number }): Pose {
  const f = freeArm(stander(o.twist));
  const sh = f.j('shoulderR');
  const gap = o.gap ?? 5;
  const el: V3 = [sh[0] - gap, sh[1] - Math.sqrt(33 * 33 - gap * gap - 9), sh[2] + 3];
  const a = ((out - (o.twist ?? 0)) * Math.PI) / 180;
  const fore: V3 = [-Math.sin(a), 0, Math.cos(a)];
  f.armTo('R', madd3(el, fore, 25.9), { pole: sub3(el, sh), hand: fore });
  // Thumb up: the palm faces the stomach, then forward as the forearm swings out.
  f.palm('R', [Math.cos(a), 0, Math.sin(a)]);
  const pulley: V3 = [TOWER_X - 6, 109, 12];
  return f.pose(view, { note, props: tower(TOWER_X, 12, pulley), camera });
}

/** Upper arm at shoulder height, 30° in front of straight out; `up` = forearm angle above level. */
export function raised(up: number, note: string): Pose {
  const f = freeArm(stander());
  f.arm('R', { elev: 88, plane: 25, elbow: 90, rot: -up });
  const fore = norm3(sub3(f.j('wristR'), f.j('elbowR')));
  const upper = norm3(sub3(f.j('elbowR'), f.j('shoulderR')));
  // Overhand grip: palm down with the forearm level, forward with it upright.
  const palm: V3 = [upper[1] * fore[2] - upper[2] * fore[1], upper[2] * fore[0] - upper[0] * fore[2], upper[0] * fore[1] - upper[1] * fore[0]];
  f.palm('R', palm[1] - palm[2] < 0 ? palm : [-palm[0], -palm[1], -palm[2]]);
  const x = f.j('elbowR')[0];
  return f.pose('side', { note, props: tower(x, 100, [x, 118, 92]), camera: { yaw: 118, pitch: 14 } });
}

/** On the left side, head toward +x, front facing +z; `up` = forearm angle above level. */
function sideLying(up: number, note: string): Pose {
  const f = figure({ pelvis: [0, 17, 0], roll: -90 })
    .spine({ side: [-3, -5, -2], flex: 4 })
    .head({ side: 0, flex: 4 })
    .shoulder('L', { protract: 38, elevate: 14 })
    .leg('R', { flex: 38, abd: -12, knee: 60, ankle: 10, toeOut: 0 })
    .leg('L', { flex: 38, abd: 1, knee: 60, ankle: 10, toeOut: 0 })
    .arm('L', { elev: 165, plane: 70, elbow: 10 });
  f.palm('L', 'up');
  const sh = f.j('shoulderR');
  const hip = f.j('hipR');
  const along = norm3(sub3(hip, sh));
  const el: V3 = madd3([sh[0], sh[1] + 1, sh[2] + 1], along, 32.9);
  const a = (up * Math.PI) / 180;
  const fore: V3 = [0, Math.sin(a), Math.cos(a)];
  f.armTo('R', madd3(el, fore, 25.9), { pole: sub3(el, sh), hand: fore });
  f.palm('R', [0, -Math.cos(a), Math.sin(a)]);
  return f.pose('front', { note, props: [{ type: 'dumbbell', at: { mid: ['wristR', 'handR'] }, axis: [1, 0, 0] }], camera: { yaw: -20, pitch: 18 } });
}

export default (): Record<string, Pose> => ({
  start: elbowIn(-50, {}, 'front', 'Start: elbow bent 90° at the side, forearm across the stomach, cable running across the front.', CAM),
  end: elbowIn(48, {}, 'front', 'End: elbow still at the side, forearm turned out to the right.', CAM),
  'elbow-drifting-wrong': elbowIn(40, { gap: 23 }, 'front', 'End: elbow lifted away from the side, the whole arm moving outward.'),
  'elbow-drifting-right': elbowIn(48, {}, 'front', 'End: elbow close to the side, only the forearm turned out.'),
  'torso-twisting-wrong': elbowIn(48, { twist: -38 }, 'top', 'Seen from above: the whole upper body turned to the right to move the handle.'),
  'torso-twisting-right': elbowIn(48, {}, 'top', 'Seen from above: chest facing forward, only the forearm turned out.'),
  'var-arm-raised-start': raised(0, 'Arm raised, start: upper arm out at shoulder height, elbow bent 90°, forearm pointing at the pulley.'),
  'var-arm-raised-end': raised(82, 'Arm raised, end: upper arm still at shoulder height, forearm pointing up.'),
  'var-side-lying-start': sideLying(-25, 'Side-lying, start: on the left side, right elbow on the side of the waist, dumbbell in front of the stomach.'),
  'var-side-lying-end': sideLying(50, 'Side-lying, end: elbow still on the waist, forearm turned up.'),
});
