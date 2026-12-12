import type { Pose, Prop } from '../../../src/schema/pose';
import { dist3, figure, madd3, norm3, type Figure, type V3 } from '../fk3d';

/*
 * Cable woodchop, high to low. A cable column on the figure's right (−x) with the pulley at the top; standing side-on,
 * feet wider than shoulder-width, knees soft, one handle in both hands. Start: hands above the right shoulder, arms
 * almost straight, shoulders turned toward the pulley. End: handle pulled down and across to outside the left knee,
 * arms still long, shoulders and hips turned left, right foot pivoted onto the ball.
 */
const sides = ['R', 'L'] as const;
const sg = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);

/** Cable column to the figure's right: pulley `pulley`, frame behind it along −x. */
function towerX(pulley: V3): Prop[] {
  const back = pulley[0] - 12;
  return [
    { type: 'stack', at: [back, 0, pulley[2]], h: 60 },
    { type: 'frame', from: [back, 0, pulley[2] - 18], to: [back, 215, pulley[2] - 18], width: 5 },
    { type: 'frame', from: [back, 0, pulley[2] + 18], to: [back, 215, pulley[2] + 18], width: 5 },
    { type: 'frame', from: [back, 215, pulley[2] - 18], to: [back, 215, pulley[2] + 18], width: 5 },
    { type: 'frame', from: [back, pulley[1], pulley[2]], to: pulley, width: 3 },
  ];
}
const HIGH: V3 = [-100, 205, 2];
const LOW: V3 = [-100, 14, 2];
const props = (pulley: V3): Prop[] => [...towerX(pulley), { type: 'cable', from: { mid: ['wristR', 'handR', 'wristL', 'handL'] }, to: pulley, handle: 'single' }];

interface Opt {
  /** Whole-body turn (+ to the left), i.e. the hips. */
  yaw: number;
  twist: [number, number, number];
  pitch?: number;
  flex?: [number, number, number];
  side?: [number, number, number];
  pelvis?: V3;
  /** Where both hands hold the handle: a point, or a direction from between the shoulders (arms as long as they reach). */
  hands: V3 | { dir: V3; reach?: number };
  /** Pole for the elbows (x mirrored for the left arm). */
  pole?: V3;
  /** Right foot pivoted onto the ball (heel up, knee turned in). */
  pivotR?: boolean;
  /** Left foot pivoted (low-to-high start). */
  pivotL?: boolean;
}
function lifter(o: Opt): Figure {
  const f = figure({ pelvis: o.pelvis ?? [0, 89, 0], yaw: o.yaw, pitch: o.pitch ?? 3 })
    .spine({ flex: o.flex ?? [0, 2, 2], twist: o.twist, side: o.side ?? [0, 0, 0] })
    .head({ flex: -4, turn: o.twist[2] * 0.3 });
  if (o.pivotR) f.legTo('R', [-24, 12.5, -3], { foot: [0.35, -0.46, 0.82], pole: [0.5, 0, 1] });
  else f.legTo('R', [-26, 7, 0], { foot: 'flat', toeOut: 14 });
  if (o.pivotL) f.legTo('L', [24, 12.5, -3], { foot: [-0.35, -0.46, 0.82], pole: [-0.5, 0, 1] });
  else f.legTo('L', [26, 7, 0], { foot: 'flat', toeOut: 14 });
  const pole = o.pole ?? [0, -1, 0.2];
  let hands: V3;
  if (Array.isArray(o.hands)) hands = o.hands;
  else {
    const r = f.j('shoulderR');
    const l = f.j('shoulderL');
    const c: V3 = [(r[0] + l[0]) / 2, (r[1] + l[1]) / 2, (r[2] + l[2]) / 2];
    const d = norm3(o.hands.dir);
    const max = o.hands.reach ?? 57.5;
    let lo = 0;
    let hi = 90;
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2;
      const h = madd3(c, d, m);
      const far = Math.max(...sides.map((s) => dist3(f.j(`shoulder${s}`), [h[0] + sg(s) * 2.5, h[1], h[2]])));
      if (far > max) hi = m;
      else lo = m;
    }
    hands = madd3(c, d, lo);
  }
  for (const s of sides) {
    const w: V3 = [hands[0] + sg(s) * 2.5, hands[1], hands[2]];
    const sh = f.j(`shoulder${s}`);
    if (dist3(sh, w) > 58.6) throw new Error(`woodchop: ${s} hand out of reach (${dist3(sh, w).toFixed(1)} cm)`);
    f.armTo(s, w, { pole: [sg(s) * Math.abs(pole[0]), pole[1], pole[2]], hand: [-sg(s) * 0.3, -0.2, 1] });
  }
  // Both hands wrapped around the one handle, palms facing each other.
  f.palm('both', 'in');
  return f;
}
const pose = (f: Figure, view: Pose['view'], note: string, pulley: V3 = HIGH): Pose => f.pose(view, { note, props: props(pulley) });

const startF = lifter({ yaw: -14, twist: [-6, -10, -10], hands: { dir: [-0.4, 0.85, 0.3] }, pole: [0.3, -1, 0.4] });
const endF = lifter({ yaw: 30, twist: [4, 8, 8], pitch: 22, flex: [4, 6, 4], pelvis: [2, 81, -2], hands: { dir: [0.42, -0.85, 0.3] }, pivotR: true, pole: [0.6, 0, -1] });
const start = pose(startF, 'front', 'Start: side-on to a high pulley on the right, hands holding the handle above the right shoulder, arms almost straight, shoulders turned toward the pulley.');
const end = pose(endF, 'front', 'End: handle pulled down and across to outside the left knee, arms long, shoulders and hips turned left, right foot pivoted.');

const twistWrong = pose(
  lifter({ yaw: 0, twist: [14, 16, 14], pitch: 20, flex: [12, 14, 10], pelvis: [0, 84, -2], hands: { dir: [0.42, -0.85, 0.3] }, pole: [0.6, 0, -1] }),
  'top',
  'End, seen from above: feet and hips locked facing forward, torso bent forward and twisted hard to the left.',
);
const twistRight = pose(endF, 'top', 'End, seen from above: back foot pivoted, hips turned with the shoulders, chest up.');

const armsWrong = pose(lifter({ yaw: -8, twist: [-2, -4, -4], hands: { dir: [-0.1, -0.35, 1], reach: 30 }, pole: [1, -0.6, -0.3] }), 'top', 'Mid-pull, seen from above: elbows bent sharply, hands pulled to the chest, shoulders and hips barely turned.');
const armsRight = pose(lifter({ yaw: 8, twist: [2, 4, 4], pitch: 6, hands: { dir: [0.15, -0.35, 1] }, pole: [0.3, -1, 0.3] }), 'top', 'Mid-pull, seen from above: arms long, the handle moved by turning the shoulders and hips.');

const varLowStart = pose(
  lifter({ yaw: -28, twist: [-4, -8, -8], pitch: 16, flex: [4, 6, 4], pelvis: [-2, 84, 0], hands: { dir: [-0.4, -0.8, 0.45] }, pivotL: true, pole: [0.6, 0, -1] }),
  'front',
  'Low to high, start: low pulley, hands outside the right knee in a slight squat.',
  LOW,
);
const varLowEnd = pose(
  lifter({ yaw: 16, twist: [6, 10, 10], hands: { dir: [0.4, 0.85, 0.3] }, pivotR: true, pole: [0.3, -1, 0.4] }),
  'front',
  'Low to high, end: standing tall, handle lifted up and across to above the left shoulder, right foot pivoted.',
  LOW,
);
const varSquareStart = pose(lifter({ yaw: 0, twist: [-8, -12, -12], hands: { dir: [-0.4, 0.85, 0.3] }, pole: [0.3, -1, 0.4] }), 'top', 'Start with the hips square: feet planted and hips facing forward, only the shoulders turned toward the pulley.');
const varSquareEnd = pose(lifter({ yaw: 0, twist: [8, 12, 12], pitch: 8, flex: [2, 4, 2], hands: { dir: [0.45, -0.6, 0.7] }, pole: [0.6, -0.3, -1] }), 'top', 'End with the hips square: feet planted and hips facing forward, only the shoulders turned (about 30–40°).');

export default (): Record<string, Pose> => ({
  start,
  end,
  'twisting-lower-back-wrong': twistWrong,
  'twisting-lower-back-right': twistRight,
  'pulling-with-arms-wrong': armsWrong,
  'pulling-with-arms-right': armsRight,
  'var-low-to-high-start': varLowStart,
  'var-low-to-high-end': varLowEnd,
  'var-hips-square-start': varSquareStart,
  'var-hips-square-end': varSquareEnd,
});
