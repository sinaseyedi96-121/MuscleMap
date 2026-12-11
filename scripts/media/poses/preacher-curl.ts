import type { Pose, Prop } from '../../../src/schema/pose';
import { add, dn, go, ik, mul, side, trunk, type V } from '../fk';

/*
 * Preacher curl with a barbell (underhand grip), seated, armpits on the top of a pad that slopes 45° down
 * and forward. The upper arm lies on the pad (dn 45°); only the forearm moves.
 * Forearm angles (dn convention): 45 = arm straight, 60 = almost straight (bottom), 170 = top.
 */
const PELVIS: V = [0, 64];
const ANKLE: V = [36, 7];
const TOE: V = [55, 3];
const T = trunk(PELVIS, [12, 14, 12], 14, [1.5, -5]);
const S = T.shoulder;
const UPPER = 45;
const ELBOW = go(S, 33, dn(UPPER));
const UNDER: V = [-Math.SQRT1_2, -Math.SQRT1_2]; // side of the upper arm that rests on the pad

const along = (s: number, out: number): V => add(go(S, s, dn(UPPER)), mul(UNDER, out));
const props: Prop[] = [
  { type: 'frame', from: [-14, 50], to: [-14, 0], width: 3 },
  { type: 'frame', from: [14, 50], to: [14, 0], width: 3 },
  { type: 'pad', from: [-20, 54], to: [22, 54], thickness: 8 },
  // The pad sits in front of the chest and under the arm: drawn in front of the body (it does not overlap the arm).
  { type: 'pad', from: along(1, 11), to: along(37, 11), thickness: 12, layer: 'front' },
  { type: 'frame', from: along(30, 16), to: [along(30, 16)[0], 0], width: 4 },
  { type: 'barbell', at: { mid: ['wristR', 'handR'] }, plates: 'small' },
];

/** Forearm at `fore` (dn degrees); hand bent back by `bend` degrees (toward the back of the forearm). */
function pose(fore: number, note: string, bend = 0): Pose {
  const wrist = go(ELBOW, 26, dn(fore));
  return side(
    {
      head: T.head,
      neck: T.neck,
      thorax: T.thorax,
      lumbar: T.lumbar,
      pelvis: T.pelvis,
      shoulderR: S,
      elbowR: ELBOW,
      wristR: wrist,
      handR: go(wrist, 7.5, dn(fore - bend)),
      hipR: PELVIS,
      kneeR: ik(PELVIS, ANKLE, 44, 43, 1),
      ankleR: ANKLE,
      toeR: TOE,
    },
    { note, props },
  );
}

const start = pose(60, 'Bottom: upper arms on the pad, arms almost straight.');
const end = pose(170, 'Top: bar curled up, forearms nearly vertical, upper arms still on the pad.');

const lockWrong = pose(37, 'Bottom: arm locked straight and bent slightly backward on the pad.');
const lockRight = pose(60, 'Bottom: arm almost straight, lowered under control.');

const wristWrong = pose(105, 'Wrists bent back under the bar.', 55);
const wristRight = pose(105, 'Wrists straight, in line with the forearms.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'dropping-to-lockout-wrong': lockWrong,
  'dropping-to-lockout-right': lockRight,
  'wrists-bent-back-wrong': wristWrong,
  'wrists-bent-back-right': wristRight,
});
