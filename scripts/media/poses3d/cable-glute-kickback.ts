import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, madd3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Cable glute kickback, right leg working. The lifter faces a cable column (in front, z = 62), hands on a horizontal
 * grab bar of the frame, torso hinged slightly forward, standing on the left leg with a soft knee. An ankle cuff on
 * the right ankle runs to the low pulley in front. The right leg moves in the pelvis frame: `flex` is the hip angle
 * relative to the torso line (+ in front, − behind), so a hip "straight" is flex 0.
 */
const PULLEY: V3 = [-10, 13, 56];
const BAR_Y = 104;
const BAR_Z = 48;

interface Setup {
  /** Torso hinge (degrees forward from upright). */
  hinge: number;
  /** Right hip angle relative to the torso line (+ forward, − behind). */
  flex: number;
  knee?: number;
  spine?: [number, number, number];
  head?: number;
  /** Pelvis turned open toward the working side (fault): degrees. */
  open?: number;
  abd?: number;
  ankle?: number;
  /** Stand this much closer to the machine (the upright torso needs it to reach the bar). */
  z?: number;
}

function build(s: Setup): Figure {
  const open = s.open ?? 0;
  // Standing leg: left ankle under the hip, soft knee (pelvis height set for about 10° of knee bend).
  const z = s.z ?? 0;
  const f = figure({ pelvis: [0, 93.2, -4 + z], pitch: s.hinge, yaw: open, roll: -open * 0.5 })
    .spine({ flex: s.spine ?? [0, 0, 0], twist: [-open * 0.4, -open * 0.3, -open * 0.2] })
    .head({ flex: s.head ?? -s.hinge * 0.5 });
  f.legTo('L', [10, 7, -2 + z], { foot: 'flat', toeOut: 6 });
  f.leg('R', { flex: s.flex, knee: s.knee ?? 8, ankle: s.ankle ?? 15, abd: s.abd ?? 3, rot: open ? -15 : 0, toeOut: 4 });
  const j0 = f.joints();
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const sh = j0[`shoulder${side}`];
    let w: V3 = [sgn * 22, BAR_Y, BAR_Z];
    const d = sub3(w, sh);
    const dl = Math.hypot(...d);
    if (dl > 57.5) w = madd3(sh, d, 57.5 / dl);
    f.armTo(side, w, { pole: [sgn * 0.5, -1, -0.3], hand: [0, -0.3, 1] });
  }
  // Overhand on the grab bar: palms down.
  f.palm('both', 'down');
  return f;
}

const MACHINE: Prop[] = [
  { type: 'frame', from: [0, 0, 64], to: [0, 205, 64], width: 7 },
  { type: 'frame', from: [-30, 0, 70], to: [30, 0, 70], width: 5 },
  { type: 'stack', at: [0, 0, 78], h: 80 },
  { type: 'frame', from: [0, BAR_Y, 64], to: [0, BAR_Y, BAR_Z], width: 4 },
  { type: 'bar', at: [0, BAR_Y, BAR_Z], length: 70 },
  { type: 'frame', from: [-10, 13, 64], to: PULLEY, width: 3 },
];

const pose = (s: Setup, view: Pose['view'], note: string, marks?: Mark[]): Pose =>
  build(s).pose(view, { note, props: [...MACHINE, { type: 'cable', from: 'ankleR', to: PULLEY, handle: 'none' }], marks });

const START: Setup = { hinge: 18, flex: 34, knee: 34, ankle: 0 };
const END: Setup = { hinge: 18, flex: -14, knee: 8 };
const start = pose(START, 'side', 'Start: facing the machine, hands on the frame, torso hinged slightly forward, standing on the left leg; right leg just in front of the hip, cuff to the low pulley.');
const end = pose(END, 'side', 'End: right leg pushed back, hip a little past straight, knee nearly straight; pelvis and lower back unchanged.');

const archWrong = pose({ hinge: 38, flex: -30, knee: 6, spine: [-14, -8, 0], head: -9 }, 'side', 'End: right leg high behind, lower back clearly arched, chest lifted.');
const archRight = pose(END, 'side', 'End: hip just past straight, lower back neutral.');

const openWrong = pose({ ...END, open: 24, flex: -22, abd: 24 }, 'back', 'End, seen from behind: pelvis turned open toward the working side, leg swinging up and out.');
const openRight = pose(END, 'back', 'End, seen from behind: hips square to the machine, leg straight back.');

// ---- variations (each a looping rep: leg in front -> leg pushed back)
const varStraightStart = pose({ hinge: 18, flex: 24, knee: 10, ankle: 0 }, 'side', 'Leg straight, start: right leg just in front of the hip, knee nearly straight.');
const varStraight = pose({ ...END, knee: 4 }, 'side', 'Leg straight, end: right leg pushed back with the knee nearly straight.');
const varBentStart = pose({ hinge: 18, flex: 34, knee: 90, ankle: 0 }, 'side', 'Knee bent about 90°, start: thigh in front of the hip, knee kept bent.');
const varBent = pose({ hinge: 18, flex: -14, knee: 90 }, 'side', 'Knee bent about 90°: the sole of the foot faces up and back.');
const UP = { hinge: 4, z: 10, head: -2 };
const varUprightStart = pose({ ...START, ...UP }, 'side', 'Torso upright, start: standing tall close to the machine, right leg in front of the hip.');
const varUpright = pose({ ...END, ...UP, flex: -24, knee: 16, ankle: 30 }, 'side', 'Torso upright, end: right leg back, hip just past straight; less range than when hinged.');
const varHingedEnd = pose({ hinge: 40, flex: -10, knee: 8, head: -14 }, 'side', 'Torso hinged about 40° forward, end: right leg pushed back in line with the torso.');
const varHinged = pose({ hinge: 40, flex: 60, knee: 48, ankle: 0, head: -14 }, 'side', 'Torso hinged about 40° forward, right hip bent about 60° at the start.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'overarching-wrong': archWrong,
  'overarching-right': archRight,
  'hip-rotating-wrong': openWrong,
  'hip-rotating-right': openRight,
  'var-knee-straight-start': varStraightStart,
  'var-knee-straight-end': varStraight,
  'var-knee-bent-start': varBentStart,
  'var-knee-bent-end': varBent,
  'var-upright-start': varUprightStart,
  'var-upright-end': varUpright,
  'var-hinged-start': varHinged,
  'var-hinged-end': varHingedEnd,
});
