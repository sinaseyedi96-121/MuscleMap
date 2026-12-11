import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add, arm3, mul, rot, side, sideOf, sub, trunk, unit, type Trunk, type V } from '../fk';

/*
 * Lying leg curl, side view: prone on the bench, head toward +x (front of the body facing down), knees just
 * off the end of the pad and level with the machine's pivot (hub, lever arm behind the leg). The pad rides
 * on the back of the lower legs just above the heels via an `along` point on the knee→ankle bone, so it
 * follows the shin through the curl. Hands hold the handles at the front of the bench.
 */
const PAD_TOP = 62;
const HIP: V = [0, 75];
const PIVOT: V = [-43.7, 70];
const HANDLE: V = [74, 54];
const BASE = trunk(HIP, [92, 88, 92], 96, [1, -5]);

const ROLLER_AT = { along: ['kneeR', 'ankleR'], t: 0.86, off: -12.3 } as const;
const BENCH: Prop[] = [
  { type: 'frame', from: [-24, PAD_TOP - 4], to: [-24, 0], width: 4 },
  { type: 'frame', from: [62, PAD_TOP - 4], to: [62, 0], width: 4 },
  { type: 'frame', from: [62, HANDLE[1]], to: HANDLE, width: 3 },
  { type: 'pad', from: [-36, PAD_TOP - 4], to: [70, PAD_TOP - 4], thickness: 8 },
];
const MACHINE = (pivot: V): Prop[] => [
  { type: 'frame', from: pivot, to: { ...ROLLER_AT, along: ['kneeR', 'ankleR'] }, width: 4, layer: 'back' },
  { type: 'roller', at: { ...ROLLER_AT, along: ['kneeR', 'ankleR'] }, r: 6.5 },
  { type: 'bar', at: pivot, layer: 'front' },
  { type: 'bar', at: HANDLE, layer: 'front' },
];

/** Lower leg for a knee bend `flex` (degrees) relative to the thigh; foot at its neutral 78° to the shin. */
function lowerLeg(hip: V, knee: V, flex: number) {
  const s = rot(unit(sub(knee, hip)), -flex);
  const ankle = add(knee, mul(s, 43));
  return { ankle, toe: add(ankle, mul(rot(s, 78), 19.4)) };
}

function pose(t: Trunk, knee: V, flex: number, note: string, pivot: V = PIVOT, marks: Mark[] = []): Pose {
  const l = lowerLeg(t.pelvis, knee, flex);
  // Handles sit at the sides of the bench: the elbows bend out to the side, so the arm is placed in 3D.
  const hd = unit(sub(HANDLE, t.shoulder));
  const a = arm3([-18, t.shoulder[1], t.shoulder[0]], [-27, HANDLE[1] - 4 * hd[1], HANDLE[0] - 4 * hd[0]], [-1, -0.3, -0.2], [0, hd[1], hd[0]]);
  return side(
    {
      head: t.head,
      neck: t.neck,
      thorax: t.thorax,
      lumbar: t.lumbar,
      pelvis: t.pelvis,
      shoulderR: t.shoulder,
      elbowR: sideOf(a.elbow),
      wristR: sideOf(a.wrist),
      handR: sideOf(a.hand),
      hipR: t.pelvis,
      kneeR: knee,
      ankleR: l.ankle,
      toeR: l.toe,
    },
    { note, props: [...BENCH, ...MACHINE(pivot)], marks },
  );
}

const start = pose(BASE, PIVOT, 12, 'Start: lying face down, knees just off the pad and level with the pivot, legs almost straight.');
const end = pose(BASE, PIVOT, 125, 'Top: heels curled toward the glutes, hips pressed into the pad.');

// Hips lifting at the top: pelvis rises off the pad, lower back arches; the knees stay at the pivot.
const LIFT_HIP: V = [PIVOT[0] + Math.sqrt(44 * 44 - 14 * 14), PIVOT[1] + 14];
const LIFT_T = trunk(LIFT_HIP, [118, 92, 90], 96, [1, -5]);
const liftWrong = pose(LIFT_T, PIVOT, 125, 'Top: hips raised off the bench, lower back arched.');
const liftRight = pose(BASE, PIVOT, 125, 'Top: hips pressed into the pad.');

// Knee off the pivot: lying too far up the bench, knees on the pad about 10 cm from the pivot.
const PIVOT_LINE: Mark[] = [{ type: 'line', from: [PIVOT[0], PIVOT[1] + 16], to: [PIVOT[0], PIVOT[1] - 16], dashed: true }];
const UP: V = [10, 0];
const offWrong = pose(trunk(add(HIP, UP), [92, 88, 92], 96, [1, -5]), add(PIVOT, UP), 12, "Knee joint well away from the machine's pivot.", PIVOT, PIVOT_LINE);
const offRight = pose(BASE, PIVOT, 12, 'Knee joint level with the pivot, pad just above the heels.', PIVOT, PIVOT_LINE);

export default (): Record<string, Pose> => ({
  start,
  end,
  'hips-lifting-wrong': liftWrong,
  'hips-lifting-right': liftRight,
  'knee-off-pivot-wrong': offWrong,
  'knee-off-pivot-right': offRight,
});
