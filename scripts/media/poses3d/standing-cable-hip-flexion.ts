import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure, type V3 } from '../fk3d';

/*
 * Standing cable hip flexion, right leg working. The lifter faces away from a low pulley (behind, z = −78), ankle cuff
 * on the right ankle, standing on the left leg with a soft knee. The left hand holds an upright post beside the
 * standing leg, the right hand rests on the hip. The right leg moves in the pelvis frame: `flex` is the hip angle
 * relative to the torso line (− behind, + in front).
 */
const PULLEY: V3 = [-10, 13, -72];
const POST_X = 40;
const POST_Z = 16;

interface Setup {
  flex: number;
  knee: number;
  pitch?: number;
  spine?: [number, number, number];
  side?: [number, number, number];
  head?: number;
  ankle?: number;
  abd?: number;
  /** Pelvis tipped sideways (+ = right side hiked) and shifted. */
  hike?: number;
  shiftX?: number;
}

function build(s: Setup): Figure {
  const hike = s.hike ?? 0;
  const f = figure({ pelvis: [s.shiftX ?? 0, 93, 0], pitch: s.pitch ?? 1, roll: -hike })
    .spine({ flex: s.spine ?? [0, 0, 0], side: s.side ?? [0, 0, 0] })
    .head({ flex: s.head ?? 0 })
    .leg('R', { flex: s.flex, knee: s.knee, ankle: s.ankle ?? 0, abd: s.abd ?? 1, toeOut: 4 })
    .legTo('L', [10, 7, 0], { foot: 'flat', toeOut: 6 });
  const j = f.joints();
  f.armTo('L', [POST_X - 3, 108, POST_Z - 7], { pole: s.spine && s.spine[0] > 0 ? [0.6, 0.2, -1] : [0.6, -1, -0.5], hand: [0.15, 0.1, 1] });
  f.armTo('R', [j.hipR[0] - 9, j.hipR[1] + 13, j.hipR[2] + 1], { pole: [-1, 0, -0.5], hand: [0.5, -0.5, 0.6] });
  return f.palm('L', 'out').palm('R', 'in');
}

const MACHINE: Prop[] = [
  { type: 'frame', from: [-10, 0, -80], to: [-10, 200, -80], width: 7 },
  { type: 'frame', from: [-40, 0, -86], to: [20, 0, -86], width: 5 },
  { type: 'stack', at: [-10, 0, -94], h: 80 },
  { type: 'frame', from: [-10, 13, -80], to: PULLEY, width: 3 },
  { type: 'frame', from: [POST_X + 2, 0, POST_Z], to: [POST_X + 2, 150, POST_Z], width: 4 },
  { type: 'box', at: [POST_X + 2, 0, POST_Z], size: [26, 3, 34] },
];
const pose = (s: Setup, view: Pose['view'], note: string, marks?: Mark[]): Pose =>
  build(s).pose(view, { note, props: [...MACHINE, { type: 'cable', from: 'ankleR', to: PULLEY, handle: 'none' }], marks });

const START: Setup = { flex: -14, knee: 22, ankle: 8 };
const END: Setup = { flex: 88, knee: 84 };
const start = pose(START, 'side', 'Start: facing away from the pulley, standing tall on the left leg, right leg a little behind the hip.');
const end = pose(END, 'side', 'Top: right knee at about hip height, torso upright and still.');

const leanWrong = pose({ flex: 82, knee: 80, pitch: -12, spine: [-10, -8, 0], head: 12 }, 'side', 'Top: torso thrown back, lower back arched to swing the knee up.');
const leanRight = pose(END, 'side', 'Top: torso tall, only the thigh has moved.');
const tuckWrong = pose({ flex: 68, knee: 84, pitch: 2, spine: [18, 20, 14], head: 12 }, 'side', 'Top: chest curled down toward the knee, back rounded, thigh short of hip height.');
const tuckRight = pose(END, 'side', 'Top: chest up, the knee comes to hip height.');
const hikeWrong = pose({ ...END, hike: 13, side: [2, 5, 4], shiftX: 3, abd: -8 }, 'front', 'Top: the hip of the working leg hiked up, trunk leaning over the standing leg.');
const hikeRight = pose(END, 'front', 'Top: hips level, trunk upright.');

const straightStart = pose({ flex: -14, knee: 4, ankle: -14 }, 'side', 'Leg straight, start: right leg a little behind the hip.');
const straightEnd = pose({ flex: 48, knee: 3, ankle: 4 }, 'side', 'Leg straight, top: right leg swung forward to about 45-50 degrees, knee straight.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'leaning-back-wrong': leanWrong,
  'leaning-back-right': leanRight,
  'curling-down-wrong': tuckWrong,
  'curling-down-right': tuckRight,
  'hiking-hip-wrong': hikeWrong,
  'hiking-hip-right': hikeRight,
  'var-leg-straight-start': straightStart,
  'var-leg-straight-end': straightEnd,
});
