import type { Pose, Prop } from '../../../src/schema/pose';
import { add, armAngles, go, ik, mul, side, sub, trunk, unit, type Trunk, type V } from '../fk';

/*
 * Incline dumbbell curl: backrest at about 55° (trunk leaning back 35° from vertical), seat top y ≈ 46,
 * feet flat. Upper arms hang straight down behind the torso line and stay there; only the forearms move.
 * Palms forward, so the side view sees the dumbbells end-on.
 */
const ANKLE: V = [42, 7];
const TOE: V = [61, 3];
const PELVIS: V = [0, 58];
const SH: V = [0, -5];
const DB: Prop = { type: 'dumbbell', at: { mid: ['wristR', 'handR'] }, orientation: 'end' };

const recline = (lean: number, pelvis: V = PELVIS): Trunk => trunk(pelvis, [lean, lean + 3.4, lean - 2.5], lean + 4, SH);

/** Backrest along the trunk (surface touching the upper back), seat and frames. */
function bench(t: Trunk): Prop[] {
  const dir = unit(sub(t.neck, t.pelvis));
  const back: V = [-dir[1], dir[0]];
  const from = go(add(t.pelvis, mul(back, 16)), 6, dir);
  const to = go(from, 74, dir);
  return [
    { type: 'frame', from: [-16, 40], to: [-16, 0], width: 3 },
    { type: 'frame', from: [20, 40], to: [20, 0], width: 3 },
    { type: 'frame', from: go(from, 30, dir), to: [go(from, 30, dir)[0], 0], width: 3 },
    { type: 'pad', from: [-18, 42], to: [26, 43.5], thickness: 8 },
    { type: 'pad', from, to, thickness: 8 },
  ];
}

/** `seat`: the trunk that lies on the backrest (sets the bench angle); defaults to the lifter's own trunk. */
function pose(t: Trunk, upper: number, fore: number, note: string, seat: Trunk = t): Pose {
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
      kneeR: ik(t.pelvis, ANKLE, 44, 43, 1),
      ankleR: ANKLE,
      toeR: TOE,
    },
    { note, props: [...bench(seat), DB] },
  );
}

const T = recline(-35);
const start = pose(T, 0, 0, 'Start: back on the 55° bench, arms hanging straight down, palms forward.');
const end = pose(T, 0, 128, 'Top: dumbbells curled up, upper arms still hanging straight down.');

// Shoulders off the bench: upper back peeled off the pad, shoulders rolled forward, elbows swung forward.
const OFF = trunk(PELVIS, [-30, -14, 6], 14, [3.5, -4]);
const offWrong = pose(OFF, 42, 160, 'Shoulders lifted off the pad, elbows swung forward.', T);
const offRight = pose(T, 0, 128, 'Back and shoulders on the pad, upper arms hanging straight down.');

// Bench too low: about 20° incline, so straight-hanging arms end up far behind the torso line.
const LOW = recline(-68, [4, 56]);
const lowWrong = pose(LOW, 0, 0, 'Bench nearly flat, arms hanging far behind the body, front of the shoulder deeply stretched.');
const lowRight = pose(T, 0, 0, 'Bench at about 55°, arms hanging comfortably below the shoulders.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'shoulders-off-bench-wrong': offWrong,
  'shoulders-off-bench-right': offRight,
  'bench-too-low-wrong': lowWrong,
  'bench-too-low-right': lowRight,
});
