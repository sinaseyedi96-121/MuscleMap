import type { Pose, Prop } from '../../../src/schema/pose';
import { armAngles, HEAD_UPRIGHT, ik, side, trunk, UPRIGHT, type Trunk, type V } from '../fk';

/*
 * Standing hammer curl, palms facing in (thumbs up), so the side view sees the dumbbell in profile.
 * Props are shared by all keyframes, so the dumbbell stays level (true at the bottom; at the top it really
 * tilts with the forearm).
 */
const DB: Prop = { type: 'dumbbell', at: { mid: ['wristR', 'handR'] }, orientation: 'side' };

function pose(t: Trunk, upper: number, fore: number, note: string, hip?: V): Pose {
  const a = armAngles(t.shoulder, upper, fore);
  const h = hip ?? t.pelvis;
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
      hipR: h,
      kneeR: hip ? ik(h, [0, 7], 44, 43, 1) : [2, 50],
      ankleR: [0, 7],
      toeR: [19, 3],
    },
    { note, props: [DB] },
  );
}

const TALL = trunk([0, 93], UPRIGHT, HEAD_UPRIGHT, [0, -5]);
const start = pose(TALL, 2, 6, 'Start: standing tall, arms down, palms facing the thighs.');
const end = pose(TALL, 4, 138, 'Top: dumbbells curled to the shoulders, elbows still by the sides.');

const SWING_HIP: V = [8, 92];
const SWING = trunk(SWING_HIP, [-8, -20, -24], -14, [0, -5]);
const swingWrong = pose(SWING, -8, 95, 'Hips pushed forward and torso leaning back to swing the dumbbells.', SWING_HIP);
const swingRight = pose(TALL, 3, 95, 'Standing tall, torso still.');

const forwardWrong = pose(TALL, 52, 165, 'Top: elbows moved well in front of the body.');
const forwardRight = pose(TALL, 4, 138, 'Top: elbows stay by the sides.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'swinging-wrong': swingWrong,
  'swinging-right': swingRight,
  'elbows-forward-wrong': forwardWrong,
  'elbows-forward-right': forwardRight,
});
