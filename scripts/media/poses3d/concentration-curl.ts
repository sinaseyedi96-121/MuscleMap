import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { cross3, figure, norm3, reject3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Concentration curl, right arm. Seated on the end of a flat bench (pad top at y = 44) facing +z, feet wide and flat.
 * Torso leaning forward from the hips, back straight. The back of the right upper arm rests against the inside of the
 * right thigh just above the knee and hangs straight down; palm facing left (away from the thigh). Left hand on the
 * left thigh. The forearm curls up and in, toward the right shoulder / chest, while the upper arm stays on the thigh.
 */
const DEG = Math.PI / 180;
const BENCH: Prop[] = [
  { type: 'pad', from: [0, 40, -48], to: [0, 40, 10], thickness: 8, width: 28 },
  { type: 'frame', from: [0, 36, -36], to: [0, 0, -36], width: 3 },
  { type: 'frame', from: [0, 36, -2], to: [0, 0, -2], width: 3 },
];
const ANKLE_R: V3 = [-36, 7, 34];
const ANKLE_L: V3 = [36, 7, 34];

interface Opt {
  pitch?: number;
  flex?: [number, number, number];
  twist?: number;
  armElev?: number;
  armPlane?: number;
  elbow: number;
  rot?: number;
  wrist?: number;
  pelvis?: V3;
}

function seated(o: Opt): Figure {
  const f = figure({ pelvis: o.pelvis ?? [0, 53, -8], pitch: o.pitch ?? 36 })
    .spine({ flex: o.flex ?? [6, 8, 6], twist: o.twist ?? 0 })
    .head({ flex: -2 })
    .legTo('R', ANKLE_R, { foot: 'flat', toeOut: 25, pole: [-0.7, 0.3, 1] })
    .legTo('L', ANKLE_L, { foot: 'flat', toeOut: 25, pole: [0.7, 0.3, 1] })
    .arm('R', { elev: o.armElev ?? 56, plane: o.armPlane ?? 84, elbow: o.elbow, rot: o.rot ?? 50 });
  // Left hand resting on the left thigh, a little above the knee.
  const k = f.j('kneeL');
  const h = f.j('hipL');
  const on: V3 = [h[0] + (k[0] - h[0]) * 0.7, h[1] + (k[1] - h[1]) * 0.7 + 8, h[2] + (k[2] - h[2]) * 0.7];
  f.armTo('L', on, { pole: [1, 0, -0.6], hand: [-0.3, -0.5, 1] });
  f.palm('R', 'supinated').palm('L', 'down');
  if (o.wrist) {
    // Wrist curled in (flexed) toward the palm side, i.e. toward the shoulder.
    const fore = norm3(sub3(f.j('wristR'), f.j('elbowR')));
    const palm = norm3(reject3(sub3(f.j('shoulderR'), f.j('elbowR')), fore));
    const a = o.wrist * DEG;
    const hand: V3 = [fore[0] * Math.cos(a) + palm[0] * Math.sin(a), fore[1] * Math.cos(a) + palm[1] * Math.sin(a), fore[2] * Math.cos(a) + palm[2] * Math.sin(a)];
    f.armTo('R', f.j('wristR'), { pole: sub3(f.j('elbowR'), f.j('shoulderR')), hand });
  }
  return f;
}

/** Handle perpendicular to the forearm, pointing mostly forward (palm facing left: the handle runs front to back). */
function handle(f: Figure, pref: V3): V3 {
  const fore = norm3(sub3(f.j('handR'), f.j('elbowR')));
  return norm3(reject3(pref, fore));
}
const pose = (f: Figure, view: Pose['view'], note: string, pref: V3 = [0, 0, 1], marks?: Mark[]): Pose =>
  f.pose(view, { note, marks, props: [...BENCH, { type: 'dumbbell', at: { mid: ['wristR', 'handR'] }, axis: handle(f, pref) }] });

const startF = seated({ elbow: 4 });
const endF = seated({ elbow: 138 });
const start = pose(startF, 'front', 'Bottom: seated, leaning forward, back of the right upper arm against the inner thigh above the knee, arm hanging straight, palm facing left.');
const end = pose(endF, 'front', 'Top: right elbow fully bent, dumbbell curled up toward the right shoulder, upper arm still on the thigh.');

// Heaving: torso sat up and twisted to the right, right shoulder pulled back, upper arm lifted off the thigh.
const heaveF = seated({ pitch: 14, flex: [2, 3, 2], twist: -14, armElev: 30, armPlane: 70, elbow: 125 });
const heaveWrong = pose(heaveF, 'front', 'Top reached by sitting the torso up and twisting it, right shoulder pulled back, upper arm off the thigh.');
const heaveRight = pose(endF, 'front', 'Top: torso still leaning forward, upper arm resting on the thigh.');

// Wrist curling in at the top. Seen straight along the bend's axis (front-right, yaw ~37) the dumbbell's handle points
// at the camera and its near plate covers the hand, so the pair is seen from further right and above (yaw 55, pitch
// 25): the plates sit beside the hand, the curled hand shows narrow and upright off the dashed forearm line, the
// straight one broad and in line with it. Short labels name the difference at phone size.
const FORE_LINE: Mark[] = [{ type: 'line', from: { along: ['elbowR', 'wristR'], t: 0.6 }, to: { along: ['elbowR', 'wristR'], t: 1.6 }, dashed: true }];
const WRIST_CAM = { yaw: 55, pitch: 25 };
const wristPose = (f: Figure, note: string, label: string): Pose =>
  f.pose('side', {
    note,
    marks: [...FORE_LINE, { type: 'label', at: { joint: 'wristR', dx: -30, dy: -22 }, text: label, anchor: 'middle' }],
    camera: WRIST_CAM,
    props: [...BENCH, { type: 'dumbbell', at: { mid: ['wristR', 'handR'] }, axis: handle(f, [0, 0, 1]) }],
  });
const wristWrong = wristPose(seated({ elbow: 125, wrist: 70 }), 'Top: wrist bent strongly toward the forearm (curled in).', 'wrist curled in');
const wristRight = wristPose(seated({ elbow: 125 }), 'Top: wrist straight, knuckles in line with the forearm.', 'wrist straight');

// Thumb up (hammer grip): the palm a quarter turn from palm-up toward palm-down (facing the body), the handle across it.
function thumbUp(f: Figure, note: string): Pose {
  const sup = f.pose('front').palms!.R!;
  const fore = norm3(sub3(f.j('wristR'), f.j('elbowR')));
  const neutral = norm3(cross3(sup, fore));
  f.palm('R', neutral);
  const axis = norm3(cross3(fore, neutral));
  return f.pose('front', { note, props: [...BENCH, { type: 'dumbbell', at: { mid: ['wristR', 'handR'] }, axis }] });
}
const varThumbStart = thumbUp(seated({ elbow: 4 }), 'Bottom with the thumb up: arm hanging against the inner thigh, palm facing the body.');
const varThumbEnd = thumbUp(seated({ elbow: 138 }), 'Top with the thumb up: palm facing the body, the dumbbell upright in the hand.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'torso-heaving-wrong': heaveWrong,
  'torso-heaving-right': heaveRight,
  'wrist-curling-wrong': wristWrong,
  'wrist-curling-right': wristRight,
  'var-thumb-up-start': varThumbStart,
  'var-thumb-up-end': varThumbEnd,
});
