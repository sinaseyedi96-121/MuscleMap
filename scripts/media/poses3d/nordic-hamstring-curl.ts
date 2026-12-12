import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, madd3, type Figure, type V3 } from '../fk3d';

/*
 * Nordic hamstring curl. Kneeling on a 5 cm pad, knees hip-width (knee joints 6 cm above the pad, at z = 0), shins
 * flat on the pad behind, the ankles held down by a padded roller. The body pivots at the knees: `lean` is the angle of
 * the thighs from vertical; with straight hips the whole body follows that line. Hands ready in front of the chest,
 * or catching the floor at the bottom.
 */
const DEG = Math.PI / 180;
const PAD = 5;
const KNEE_Y = PAD + 6;
const KNEE_X = 10;
const ANKLE: [number, number] = [KNEE_Y - 1, -43];

interface Setup {
  /** Thigh angle forward from vertical (degrees). */
  lean: number;
  /** Hip bend (torso folded forward over the thighs), degrees. */
  pike?: number;
  spine?: [number, number, number];
  head?: number;
  /** Hands: in front of the chest (default), straight locked arms to the floor, or a soft push-up catch. */
  hands?: 'ready' | 'locked' | 'catch';
}

function build(s: Setup): Figure {
  const hip: V3 = [0, KNEE_Y + 44 * Math.cos(s.lean * DEG), 44 * Math.sin(s.lean * DEG)];
  const f = figure({ pelvis: hip, pitch: s.lean + (s.pike ?? 0) })
    .spine({ flex: s.spine ?? [0, 0, 0] })
    .head({ flex: s.head ?? 4 });
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    // Shin flat on the pad, top of the foot down, toes pointing back.
    f.legTo(side, [sgn * KNEE_X, ANKLE[0], ANKLE[1]], { foot: [0, -0.22, -1], pole: [0, -1, 0.15] });
  }
  const hands = s.hands ?? 'ready';
  if (hands === 'ready') {
    f.arm('both', { elev: 35, plane: 85, elbow: 115, rot: 10 });
  } else {
    const j0 = f.joints();
    for (const side of ['R', 'L'] as const) {
      const sgn = side === 'R' ? -1 : 1;
      const sh = j0[`shoulder${side}`];
      if (hands === 'locked') {
        // Straight arms reaching to the floor ahead of the shoulders.
        const dy = sh[1] - 4;
        const dz = Math.sqrt(Math.max(0, 58.6 * 58.6 - dy * dy - 16));
        f.armTo(side, [sh[0] + sgn * 4, 4, sh[2] + dz], { pole: [sgn * 0.3, 0, -1], hand: [0, -0.1, 1] });
      } else {
        // Push-up bottom: hands on the floor beside the chest, elbows bent and back.
        f.armTo(side, [sh[0] + sgn * 3, 4, sh[2] + 4], { pole: [sgn * 0.5, 0.6, -1], hand: [0, -0.1, 1] });
      }
    }
  }
  // Ready: palms facing forward (the way the body falls), ready to catch. On the floor: palms down.
  f.palm('both', hands === 'ready' ? f.frame('chest').z : 'down');
  return f;
}

const MAT: Prop[] = [
  { type: 'pad', from: [0, PAD / 2, -58], to: [0, PAD / 2, 16], thickness: PAD, width: 44 },
  { type: 'roller', at: [0, ANKLE[0] + 10, ANKLE[1] - 3], r: 5, length: 40 },
  { type: 'frame', from: [-21, 0, ANKLE[1] - 3], to: [-21, ANKLE[0] + 10, ANKLE[1] - 3], width: 4 },
  { type: 'frame', from: [21, 0, ANKLE[1] - 3], to: [21, ANKLE[0] + 10, ANKLE[1] - 3], width: 4 },
];

const pose = (s: Setup, note: string, x: { props?: Prop[]; marks?: Mark[] } = {}): Pose =>
  build(s).pose('side', { note, props: [...MAT, ...(x.props ?? [])], marks: x.marks });

const start = pose({ lean: 0 }, 'Kneeling upright, ankles held down, knees, hips, shoulders and head in one vertical line, hands in front of the chest.');
const end = pose({ lean: 55 }, 'Lowered forward as one straight line to about 35° above the floor, knees the pivot, hands ready in front of the chest.');

const pikeWrong = pose({ lean: 26, pike: 58, spine: [12, 8, 3], head: 0 }, 'Mid-lowering: hips bent about 65°, torso folded forward over the thighs, lower back rounded.');
const pikeRight = pose({ lean: 40 }, 'Mid-lowering: a straight line from knees to head.');

const dropWrong = pose({ lean: 66, hands: 'locked', head: -6 }, 'Near the floor: landing on straight, locked arms.');
const dropRight = pose({ lean: 76, hands: 'catch', head: -10 }, 'Catching low with bent elbows, as in the bottom of a push-up.');

// Band from a high anchor behind, looped around the chest. Loops upright -> lowered.
function bandPose(lean: number, note: string): Pose {
  const f = build({ lean });
  const chest = madd3(f.frame('chest').o, f.frame('chest').y, -14);
  return f.pose('side', {
    note,
    props: [
      ...MAT,
      { type: 'frame', from: [0, 0, -95], to: [0, 205, -95], width: 6 },
      { type: 'frame', from: [-25, 0, -95], to: [25, 0, -95], width: 5 },
      { type: 'cable', from: chest, to: [0, 190, -92], handle: 'none' },
    ],
  });
}
const varBandStart = bandPose(0, 'Band-assisted, start: kneeling upright, a band from a high anchor behind looped around the chest.');
const varBand = bandPose(45, 'Band-assisted: a band from a high anchor behind looped around the chest, body lowered to about 45°.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'hips-piking-wrong': pikeWrong,
  'hips-piking-right': pikeRight,
  'uncontrolled-drop-wrong': dropWrong,
  'uncontrolled-drop-right': dropRight,
  'var-band-assisted-start': varBandStart,
  'var-band-assisted-end': varBand,
});
