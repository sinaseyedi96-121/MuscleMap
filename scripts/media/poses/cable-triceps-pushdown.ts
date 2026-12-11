import type { Pose, Prop } from '../../../src/schema/pose';
import { armAngles, ik, side, trunk, type Trunk, type V } from '../fk';

/*
 * Cable triceps pushdown with a straight bar, standing facing a high pulley, slight forward lean from the
 * hips, knees soft. Elbows stay at the sides; only the forearms move. Angles use the dn() convention.
 */
const HIP: V = [-1, 92.6];
const props: Prop[] = [
  { type: 'frame', from: [44, 0], to: [44, 222], width: 5 },
  { type: 'cable', from: { mid: ['wristR', 'handR'] }, to: [36, 214], handle: 'bar' },
];

function pose(t: Trunk, upper: number, fore: number, note: string): Pose {
  const a = armAngles(t.shoulder, upper, fore);
  return side(
    {
      head: t.head,
      neck: t.neck,
      thorax: t.thorax,
      lumbar: t.lumbar,
      pelvis: t.pelvis,
      shoulderR: t.shoulder,
      elbowR: a.elbow,
      wristR: a.wrist,
      handR: a.hand,
      hipR: t.pelvis,
      kneeR: ik(t.pelvis, [0, 7], 44, 43, 1),
      ankleR: [0, 7],
      toeR: [19, 3],
    },
    { note, props },
  );
}

const LEAN = trunk(HIP, [8, 10, 8], 10, [0, -5]);
const start = pose(LEAN, 6, 118, 'Top: elbows at the sides, forearms angled up, bar at chest height.');
const end = pose(LEAN, 6, 12, 'Bottom: arms straight, bar in front of the thighs, elbows still at the sides.');

const driftWrong = pose(LEAN, 58, 158, 'Top: elbows moved forward and up, away from the body.');
const driftRight = pose(LEAN, 6, 118, 'Top: elbows pinned at the sides.');

const HUNCH = trunk([-6, 90], [26, 46, 62], 58, [4, -4]);
const hunchWrong = pose(HUNCH, 30, 62, 'Torso bent far forward, upper back rounded, leaning onto the bar.');
const hunchRight = pose(LEAN, 6, 62, 'Chest up, slight forward lean from the hips.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'elbows-drifting-wrong': driftWrong,
  'elbows-drifting-right': driftRight,
  'hunched-over-wrong': hunchWrong,
  'hunched-over-right': hunchRight,
});
