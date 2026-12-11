import type { Pose, Prop } from '../../../src/schema/pose';
import { add, angUp, ik, mix, side, sub, trunk, up, type Trunk, type V } from '../fk';

/*
 * Barbell bent-over row, overhand grip. Hip hinge with the torso about 38° above the floor, knees soft,
 * bar hanging under the shoulders over the mid-foot at the start and pulled to the lower stomach.
 */
const ANKLE: V = [0, 7];
const TOE: V = [19, 3];
const BAR: Prop = { type: 'barbell', at: { mid: ['wristR', 'handR'] }, plates: 'medium' };

/** Legs from the floor up: shank and thigh angles from vertical (up() convention). */
function legs(shank: number, thigh: number) {
  const knee = add(ANKLE, [43 * up(shank)[0], 43 * up(shank)[1]]);
  const hip = add(knee, [44 * up(thigh)[0], 44 * up(thigh)[1]]);
  return { knee, hip };
}

/** Elbow from the IK solution that sits higher (rowing: elbow up and back). */
function elbowUp(shoulder: V, wrist: V): V {
  const a = ik(shoulder, wrist, 33, 26, 1);
  const b = ik(shoulder, wrist, 33, 26, -1);
  return a[1] > b[1] ? a : b;
}

function pose(t: Trunk, knee: V, wrist: V, elbow: V, note: string): Pose {
  return side(
    {
      head: t.head,
      neck: t.neck,
      thorax: t.thorax,
      lumbar: t.lumbar,
      pelvis: t.pelvis,
      shoulderR: t.shoulder,
      elbowR: elbow,
      wristR: wrist,
      handR: [wrist[0] + 0.5, wrist[1] - 7.5],
      hipR: t.pelvis,
      kneeR: knee,
      ankleR: ANKLE,
      toeR: TOE,
    },
    { note, props: [BAR] },
  );
}

/** Arms hanging straight down from the shoulder. */
function hang(t: Trunk, knee: V, note: string): Pose {
  const s = t.shoulder;
  return pose(t, knee, [s[0], s[1] - 59], [s[0], s[1] - 33], note);
}

/** Bar pulled to the stomach: grip just in front of the belly. */
function pulled(t: Trunk, knee: V, note: string): Pose {
  const u = up(angUp(sub(t.thorax, t.lumbar)));
  const f: V = [u[1], -u[0]]; // front of the torso
  const belly = mix(t.lumbar, t.thorax, 0.25);
  const grip = add(belly, [f[0] * 14, f[1] * 14]);
  const wrist = add(grip, [0, 3.75]);
  return pose(t, knee, wrist, elbowUp(t.shoulder, wrist), note);
}

const HINGE = legs(5, -42); // shins near vertical, hips well behind the heels, knees soft
const FLAT = trunk(HINGE.hip, [50, 52, 54], 40, [1, -5]);
const start = hang(FLAT, HINGE.knee, 'Start: hinged at the hips, back flat, arms straight, bar under the shoulders.');
const end = pulled(FLAT, HINGE.knee, 'End: bar pulled to the lower stomach, elbows up and back, torso angle unchanged.');

const ROUND = trunk(HINGE.hip, [28, 66, 78], 85, [3, -4]);
const roundedWrong = hang(ROUND, HINGE.knee, 'Bent over with the lower back rounded, bar hanging forward of the feet.');
const roundedRight = hang(FLAT, HINGE.knee, 'Flat back, hinged at the hips (torso about 38° above the floor), bar under the shoulders.');

const UPRIGHT = legs(8, -22);
const SWUNG = trunk(UPRIGHT.hip, [12, 14, 12], 8, [0, -5]);
const standWrong = pulled(SWUNG, UPRIGHT.knee, 'Bar at the stomach, torso swung up almost to upright.');
const standRight = pulled(FLAT, HINGE.knee, 'Bar at the stomach, torso still at the same angle as the start.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'rounded-back-wrong': roundedWrong,
  'rounded-back-right': roundedRight,
  'standing-up-wrong': standWrong,
  'standing-up-right': standRight,
});
