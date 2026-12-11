import type { Pose, Prop } from '../../../src/schema/pose';
import { add, ik, mul, side, sub, trunk, type Trunk, type V } from '../fk';

/*
 * One-arm dumbbell row, working with the near (right) arm. The far (left) hand and left knee rest on a flat
 * bench (pad top y = 44), the near (right) foot stands on the floor beside it. Head toward +x, back about
 * 15° above horizontal, support arm straight. All left joints are given (split stance).
 */
const PELVIS: V = [-19.5, 93];
const HIP_L: V = [-22, 93];
const KNEE_L: V = [-22, 49]; // kneeling on the pad
const ANKLE_L: V = [-65, 49];
const TOE_L: V = [-83, 45];
const ANKLE_R: V = [-30, 7];
const TOE_R: V = [-11, 3];
const KNEE_R = ik(PELVIS, ANKLE_R, 44, 43, 1);
const WRIST_L: V = [27.5, 47.5];
const HAND_L: V = [35, 46.5];

const props: Prop[] = [
  { type: 'frame', from: [-68, 36], to: [-68, 0], width: 3 },
  { type: 'frame', from: [36, 36], to: [36, 0], width: 3 },
  { type: 'pad', from: [-82, 40], to: [48, 40], thickness: 8 },
  { type: 'dumbbell', at: { mid: ['wristR', 'handR'] }, orientation: 'side' },
];

/** Elbow from the IK solution that sits higher (rowing: elbow up and back). */
function elbowUp(shoulder: V, wrist: V): V {
  const a = ik(shoulder, wrist, 33, 26, 1);
  const b = ik(shoulder, wrist, 33, 26, -1);
  return a[1] > b[1] ? a : b;
}

interface Shoulders {
  r: V;
  l: V;
}
/** Square torso: the far shoulder sits just behind the near one (kept within the 6 cm neck-shoulder bone). */
const square = (t: Trunk): Shoulders => ({ r: t.shoulder, l: add(t.neck, mul(sub(t.shoulder, t.neck), 1.2)) });

function pose(t: Trunk, sh: Shoulders, wristR: V, elbowR: V, note: string): Pose {
  return side(
    {
      head: t.head,
      neck: t.neck,
      thorax: t.thorax,
      lumbar: t.lumbar,
      pelvis: t.pelvis,
      shoulderR: sh.r,
      elbowR,
      wristR,
      handR: [wristR[0] + 0.5, wristR[1] - 7.5],
      hipR: PELVIS,
      kneeR: KNEE_R,
      ankleR: ANKLE_R,
      toeR: TOE_R,
      shoulderL: sh.l,
      elbowL: ik(sh.l, WRIST_L, 33, 26, -1),
      wristL: WRIST_L,
      handL: HAND_L,
      hipL: HIP_L,
      kneeL: KNEE_L,
      ankleL: ANKLE_L,
      toeL: TOE_L,
    },
    { note, props },
  );
}

/** Working arm hanging straight down. */
const hang = (t: Trunk, sh: Shoulders, note: string) => pose(t, sh, [sh.r[0], sh.r[1] - 59], [sh.r[0], sh.r[1] - 33], note);
/** Top of the row: dumbbell beside the waist, forearm about vertical, elbow up past the back. */
function top(t: Trunk, sh: Shoulders, lift: number, note: string): Pose {
  const wrist: V = [sh.r[0] - 26, sh.r[1] - 6 + lift];
  return pose(t, sh, wrist, elbowUp(sh.r, wrist), note);
}

const FLAT = trunk(PELVIS, [72, 75, 77], 84, [1, -5]);
const start = hang(FLAT, square(FLAT), 'Start: back flat, working arm hanging straight, support arm straight on the bench.');
const end = top(FLAT, square(FLAT), 0, 'End: dumbbell pulled to the waist, elbow up past the back, shoulders level.');

const ROUND = trunk(PELVIS, [55, 92, 112], 150, [2, -4]);
const roundedWrong = hang(ROUND, square(ROUND), 'Hand and knee on the bench, back rounded, head down.');
const roundedRight = hang(FLAT, square(FLAT), 'Back flat, about parallel to the floor, head in line with the spine.');

// Twisting: the torso turns open, so the near (working) shoulder rises well above the far one.
const twisted: Shoulders = { r: add(FLAT.neck, [-2.5, 6.5]), l: add(FLAT.neck, [-4.5, -6.5]) };
const twistWrong = top(FLAT, twisted, 4, 'Top of the row: torso twisted open, working shoulder well above the other one.');
const twistRight = top(FLAT, square(FLAT), 0, 'Top of the row: shoulders level, torso square to the bench.');

/** The twisted shoulders sit further from the neck than the mannequin's 6 cm (validator limit applies). */
export const stretch = ['twisting-wrong:neck-shoulderR', 'twisting-wrong:neck-shoulderL'];

export default (): Record<string, Pose> => ({
  start,
  end,
  'rounded-back-wrong': roundedWrong,
  'rounded-back-right': roundedRight,
  'twisting-wrong': twistWrong,
  'twisting-right': twistRight,
});
