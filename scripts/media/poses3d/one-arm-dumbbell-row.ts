import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, madd3, type Figure, type V3 } from '../fk3d';

/*
 * One-arm dumbbell row, right arm working. Left knee and left hand on a flat bench (pad top y = 44) that runs front
 * to back under the figure's left side (centre x = 14); right foot on the floor a little out to the side.
 * The torso is close to parallel with the floor (about 12° higher at the shoulders), head in line.
 * Start: right arm hanging straight under the shoulder, palm facing the bench (dumbbell handle front to back).
 * End: elbow pulled back toward the hip, just past the torso, dumbbell beside the lower ribs, shoulders level.
 */
const PAD_TOP = 44;
const BENCH_X = 14;
const BENCH: Prop[] = [
  { type: 'pad', from: [BENCH_X, PAD_TOP - 4, -78], to: [BENCH_X, PAD_TOP - 4, 52], thickness: 8, width: 28 },
  { type: 'frame', from: [BENCH_X, PAD_TOP - 8, -62], to: [BENCH_X, 0, -62], width: 3 },
  { type: 'frame', from: [BENCH_X, PAD_TOP - 8, 36], to: [BENCH_X, 0, 36], width: 3 },
];

type Three = [number, number, number];
interface Body {
  pitch?: number;
  spine?: Three;
  twist?: Three;
  head?: number;
  protractR?: number;
}

/** Hand and knee on the bench; returns the figure with its left side placed, the right arm still free. */
function kneeling(b: Body): Figure {
  const pitch = b.pitch ?? 78;
  const make = (y: number) =>
    figure({ pelvis: [0, y, 0], pitch })
      .spine({ flex: b.spine ?? [0, 0, 0], twist: b.twist })
      .head({ flex: b.head ?? -4 })
      .shoulder('L', { protract: 2 })
      .shoulder('R', { protract: b.protractR ?? 0 })
      // Left leg: thigh about vertical, knee on the pad, shin lying back along it, toes pointed back.
      .leg('L', { flex: pitch + 20, abd: 2, knee: 110, ankle: 66, toeOut: 0 });
  // Pelvis height that puts the left knee 5 cm above the pad (the knee's thickness).
  let f = make(90);
  f = make(90 + (PAD_TOP + 4.5 - f.j('kneeL')[1]));
  f.legTo('R', [-24, 7, -2], { foot: 'flat', toeOut: 15, pole: [-0.3, 0, 1] });
  // Left hand flat on the bench under the shoulder, a little in front of it.
  const sh = f.j('shoulderL');
  f.armTo('L', [Math.min(sh[0], BENCH_X + 8), PAD_TOP + 4, sh[2] + 6], { pole: [0.3, 0, -1], hand: [0, -0.4, 1] });
  return f;
}

/** Right arm hanging straight down. */
function hangR(f: Figure): Figure {
  const sh = f.j('shoulderR');
  return f.armTo('R', [sh[0] - 2, sh[1] - 58.4, sh[2] + 1], { pole: [-0.3, 0, -1], hand: [0, -1, 0] });
}
/** Right wrist on the trunk: `down` cm from the neck toward the hips, `below` cm under the trunk, `out` cm to the side. */
function rowR(f: Figure, down: number, below: number, out: number, pole: V3 = [-0.25, 1, -0.7], hand?: V3): Figure {
  const c = f.frame('chest');
  const p = madd3(madd3(madd3(c.o, c.y, -down), c.z, below), c.x, -out);
  return f.armTo('R', p, { pole, hand });
}

const db = (axis: V3 = [0, 0, 1]): Prop => ({ type: 'dumbbell', at: { mid: ['wristR', 'handR'] }, axis });
/** Support hand flat on the bench (palm down); the working hand holds the handle front to back, palm facing the bench. */
function palms(f: Figure, working: 'in' | 'back' = 'in'): Figure {
  return f.palm('L', 'down').palm('R', working);
}
const pose = (f: Figure, view: Pose['view'], note: string, axis?: V3, marks?: Mark[], camera?: { yaw: number; pitch: number }): Pose =>
  palms(f, axis && axis[0] !== 0 ? 'back' : 'in').pose(view, { note, props: [...BENCH, db(axis)], marks, camera });

const startF = hangR(kneeling({}));
const endF = rowR(kneeling({ protractR: -14 }), 34, 9, 20);

const start = pose(startF, 'side', 'Start: left knee and hand on the bench, back flat and about level, right arm hanging straight, palm facing the bench.');
const end = pose(endF, 'side', 'End: elbow pulled back toward the hip, just past the torso, shoulders level.');

// Rounded back, head down.
const roundWrong = pose(hangR(kneeling({ pitch: 72, spine: [16, 22, 18], head: 22, protractR: 10 })), 'side', 'Hand and knee on the bench, back rounded, head hanging down.');
const roundRight = pose(startF, 'side', 'Back flat, about parallel to the floor, head in line with the spine.');

// Twisting open at the top: chest turned toward the working side, right shoulder well above the left.
const twistF = rowR(kneeling({ twist: [-8, -14, -14], protractR: -16 }), 30, 4, 24, [-0.4, 1, -0.5]);
const twistWrong = pose(twistF, 'three-quarter', 'Top of the row: torso twisted open, the working (right) shoulder well above the other.');
const twistRight = pose(endF, 'three-quarter', 'Top of the row: shoulders level, torso square to the bench.');

// ---- variations
// Elbow flared: handle across (palm facing back toward the feet), elbow travels out to the side. Seen from the front
// (from above the upper arm hides the hand), where the elbow's path out to the side shows as well.
const flaredStartF = kneeling({});
{
  const sh = flaredStartF.j('shoulderR');
  flaredStartF.armTo('R', [sh[0] - 4, sh[1] - 58.4, sh[2] + 1], { pole: [-1, 0, -0.2], hand: [0, -1, 0] });
}
const flaredF = rowR(kneeling({ protractR: -14 }), 18, 6, 26, [-1, 0.6, 0]);
const varFlaredStart = pose(flaredStartF, 'front', 'Elbow flared, start: right arm hanging, handle across, palm facing back.', [1, 0, 0]);
const varFlaredEnd = pose(flaredF, 'front', 'Elbow flared, end: right elbow out to the side about 70° from the torso, dumbbell pulled toward the chest.', [1, 0, 0]);

// Standing staggered: left foot forward, hinged with the torso about 30° above the floor, left hand on a bench in
// front of the left side only. Default view 3/4: the stagger, the hinge and the free-hanging working arm all read
// there (in the side view the dumbbell overlaps the bench in depth).
function staggered(arm: (f: Figure) => Figure): { f: Figure; handL: V3 } {
  const f = figure({ pelvis: [0, 80, 0], pitch: 60 }).spine({ flex: [-2, 0, 0] }).head({ flex: -8 }).shoulder('R', { protract: -14 });
  f.legTo('L', [13, 7, 22], { foot: 'flat', pole: [0.1, 0, 1] });
  f.legTo('R', [-14, 7, -26], { foot: 'flat', toeOut: 12, pole: [-0.1, 0, 1] });
  const shL = f.j('shoulderL');
  const handL: V3 = [shL[0] + 2, PAD_TOP + 4, shL[2] + 8];
  f.armTo('L', handL, { pole: [0.3, 0, -1], hand: [0, -0.4, 1] });
  arm(f);
  return { f: palms(f), handL };
}
// Bench position is taken from the end figure so it stays put through the rep.
const stagEnd = staggered((f) => rowR(f, 34, 9, 20));
const stagStart = staggered((f) => {
  f.shoulder('R', { protract: 2 });
  return hangR(f);
});
// The bench runs across in front of the figure but only on the support (left) side: its near end stops just left of
// the midline, so the working arm hangs free beside it and the dumbbell clears it at the bottom.
const H = stagEnd.handL;
const STAG_PROPS: Prop[] = [
  { type: 'pad', from: [H[0] - 18, PAD_TOP - 4, H[2] + 4], to: [H[0] + 62, PAD_TOP - 4, H[2] + 4], thickness: 8, width: 28, widthAxis: [0, 0, 1] },
  { type: 'frame', from: [H[0] - 8, PAD_TOP - 8, H[2] + 4], to: [H[0] - 8, 0, H[2] + 4], width: 3 },
  { type: 'frame', from: [H[0] + 52, PAD_TOP - 8, H[2] + 4], to: [H[0] + 52, 0, H[2] + 4], width: 3 },
  db(),
];
const varStagStart: Pose = stagStart.f.pose('three-quarter', {
  note: 'Standing staggered, start: left foot forward, hinged with the torso about 30° above the floor, left hand on a bench, right arm hanging.',
  props: STAG_PROPS,
});
const varStagEnd: Pose = stagEnd.f.pose('three-quarter', {
  note: 'Standing staggered, end: right elbow pulled back toward the hip, torso still.',
  props: STAG_PROPS,
});

export default (): Record<string, Pose> => ({
  start,
  end,
  'rounded-back-wrong': roundWrong,
  'rounded-back-right': roundRight,
  'twisting-wrong': twistWrong,
  'twisting-right': twistRight,
  'var-elbow-flared-start': varFlaredStart,
  'var-elbow-flared-end': varFlaredEnd,
  'var-standing-staggered-start': varStagStart,
  'var-standing-staggered-end': varStagEnd,
});
