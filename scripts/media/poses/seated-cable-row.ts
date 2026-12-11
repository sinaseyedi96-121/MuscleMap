import type { Pose, Prop } from '../../../src/schema/pose';
import { add, armAngles, ik, reach, side, trunk, type Trunk, type V } from '../fk';

/*
 * Seated cable row with a close neutral (V) handle. Seat top at y = 42, feet on a slanted foot plate,
 * knees slightly bent. The low pulley sits in front of the foot plate at the height that makes the
 * cable about horizontal at the end of the pull. The cable runs between the legs: drawn behind the body.
 */
const PELVIS: V = [0, 52];
const ANKLE: V = [83, 34];
const TOE: V = [88.5, 52.6];
const KNEE = ik(PELVIS, ANKLE, 44, 43, 1);
const PULLEY: V = [112, 64];

const props: Prop[] = [
  { type: 'frame', from: [-26, 34], to: [-26, 0], width: 3 },
  { type: 'frame', from: [20, 34], to: [20, 0], width: 3 },
  { type: 'pad', from: [-40, 38], to: [32, 38], thickness: 8 },
  { type: 'frame', from: [93.5, 26], to: [93.5, 0], width: 4 },
  { type: 'frame', from: [91, 24], to: [94.5, 62], width: 3.5 },
  { type: 'cable', from: { mid: ['wristR', 'handR'] }, to: PULLEY, handle: 'single', layer: 'back' },
];

function pose(t: Trunk, arm: { elbow: V; wrist: V; hand: V }, note: string): Pose {
  return side(
    {
      head: t.head,
      neck: t.neck,
      thorax: t.thorax,
      lumbar: t.lumbar,
      pelvis: t.pelvis,
      shoulderR: t.shoulder,
      elbowR: arm.elbow,
      wristR: arm.wrist,
      handR: arm.hand,
      hipR: PELVIS,
      kneeR: KNEE,
      ankleR: ANKLE,
      toeR: TOE,
    },
    { note, props },
  );
}

/** Straight arms reaching along the cable toward the pulley. */
function reachOut(t: Trunk) {
  const d = [PULLEY[0] - t.shoulder[0], PULLEY[1] - t.shoulder[1]];
  const a = (Math.atan2(d[0], -d[1]) * 180) / Math.PI; // dn() angle toward the pulley
  return armAngles(t.shoulder, a, a, a + 4);
}
/** Handle pulled in to the lower ribs, elbows back past the torso. */
function pullIn(t: Trunk) {
  const fwd: V = [Math.cos(-angleOf(t)), Math.sin(-angleOf(t))];
  const grip = add(t.thorax, add([fwd[0] * 17, fwd[1] * 17], [0, -3]));
  return reach(t.shoulder, grip, { handDir: fwd, side: -1 });
}
/** Lean of the lower trunk (radians, + forward) to orient "in front of the body". */
const angleOf = (t: Trunk): number => Math.atan2(t.thorax[0] - t.pelvis[0], t.thorax[1] - t.pelvis[1]);

// Start: hinge forward about 20° from the hips with a neutral spine, arms straight, shoulders let forward a little.
const START_T = trunk(PELVIS, [20, 22, 20], 18, [2.5, -5]);
const start = pose(START_T, reachOut(START_T), 'Start: leaning forward slightly from the hips, back neutral, arms straight.');
// End: torso about upright, shoulder blades squeezed back, handle at the lower ribs.
const END_T = trunk(PELVIS, [-2, 0, -2], 0, [-2, -5.5]);
const end = pose(END_T, pullIn(END_T), 'End: torso about upright, handle pulled to the lower ribs, elbows back.');

const ROUND_T = trunk(PELVIS, [8, 52, 62], 82, [5, -3.5]);
const roundedWrong = pose(ROUND_T, reachOut(ROUND_T), 'Start: reaching forward with the lower back rounded and the head down.');
const roundedRight = pose(START_T, reachOut(START_T), 'Start: leaning forward slightly from the hips with a neutral spine, arms straight.');

const ROCK_T = trunk(PELVIS, [-26, -30, -30], -18, [-2, -5.5]);
const rockWrong = pose(ROCK_T, pullIn(ROCK_T), 'End: torso leaning far back past upright, using body weight.');
const rockRight = pose(END_T, pullIn(END_T), 'End: torso about upright, handle pulled to the lower ribs.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'rounded-back-wrong': roundedWrong,
  'rounded-back-right': roundedRight,
  'rocking-back-wrong': rockWrong,
  'rocking-back-right': rockRight,
});
