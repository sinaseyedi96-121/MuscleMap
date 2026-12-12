import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure, type V3 } from '../fk3d';

/*
 * Parallel-bar dip. Two bars run front to back, 52 cm apart (wrists on x = ±26), the wrists at 132 cm. Palms face in,
 * hands along the bars. The body is placed by its right shoulder relative to the right wrist; the arms are solved with
 * IK onto the bars, elbows pointing back. Knees bent, feet behind. Top: arms straight, slight forward lean.
 * Bottom: upper arms about parallel to the floor, torso leaning ~20° forward.
 */
const BAR_Y = 132;
const BAR_X = 26;
const G: V3 = [-BAR_X, BAR_Y, 0];

interface Spec {
  /** Right shoulder relative to the right wrist (x is ignored: the shoulders stay at their natural width). */
  sh: [number, number];
  pitch: number;
  flex?: [number, number, number];
  elevate?: number;
  protract?: number;
  head?: number;
  /** Elbow direction for the right arm (mirrored). */
  pole?: V3;
  /** Hip flexion relative to vertical thighs (the body's pitch is added), knee flexion. */
  legs?: { flex: number; knee: number };
}

function dipper(s: Spec): Figure {
  const f = figure({ pelvis: [0, 100, 0], pitch: s.pitch })
    .spine({ flex: s.flex ?? [0, 2, 2] })
    .head({ flex: s.head ?? -s.pitch * 0.6 })
    .shoulder('both', { elevate: s.elevate ?? -6, protract: s.protract ?? -4 })
    .leg('both', { flex: s.pitch + (s.legs?.flex ?? 4), knee: s.legs?.knee ?? 85, abd: 3, ankle: 20 });
  const sx = f.j('shoulderR')[0] - f.j('pelvis')[0];
  f.at('shoulderR', [sx, BAR_Y + s.sh[0], s.sh[1]]);
  const pole = s.pole ?? [-0.15, 0, -1];
  f.armTo('R', G, { pole, hand: [0, -0.35, 1] });
  f.armTo('L', [BAR_X, BAR_Y, 0], { pole: [-pole[0], pole[1], pole[2]], hand: [0, -0.35, 1] });
  // Neutral grip on the bars: palms facing each other and down onto the bars, thumbs forward.
  f.palm('R', [1, -0.7, 0]).palm('L', [-1, -0.7, 0]);
  return f;
}

const BARS: Prop[] = [];
for (const x of [-BAR_X, BAR_X]) {
  BARS.push(
    { type: 'bar', at: [x, BAR_Y - 1.5, 2], axis: [0, 0, 1], length: 90 },
    { type: 'frame', from: [x, BAR_Y - 1.5, -40], to: [x, 0, -40], width: 5 },
    { type: 'frame', from: [x, BAR_Y - 1.5, 44], to: [x, 0, 44], width: 5 },
  );
}
const make = (f: Figure, view: Pose['view'], note: string, marks?: Mark[]): Pose => f.pose(view, { note, props: BARS, marks });

const TOP: Spec = { sh: [57, 4], pitch: 8 };
const BOTTOM: Spec = { sh: [27, 17], pitch: 20 };
const startF = dipper(TOP);
const endF = dipper(BOTTOM);
const start = make(startF, 'side', 'Top: supported on straight arms, shoulders pressed down, slight forward lean, knees bent.');
const end = make(endF, 'side', 'Bottom: upper arms about parallel to the floor, torso leaning slightly forward, chest up.');

// Too deep: shoulders far below the elbows, upper arms pointing steeply up behind, shoulders rolled forward.
const deepWrong = make(
  dipper({ sh: [8, 16], pitch: 26, flex: [2, 8, 14], protract: 16, elevate: 8, head: -6, pole: [-0.1, 0.6, -1] }),
  'side',
  'Bottom: shoulders far below the elbows, upper arms pointing steeply up behind, shoulders rolled forward.',
);
const deepRight = make(endF, 'side', 'Bottom: upper arms about parallel to the floor, chest up, shoulders back.');

// Shrugged (front view, top): shoulders hiked to the ears, the trunk hanging lower between them.
const shrugWrong = make(dipper({ ...TOP, elevate: 26 }), 'front', 'Top: shoulders hiked up next to the ears, neck looks short.');
const shrugRight = make(startF, 'front', 'Top: shoulders pressed down away from the ears, long neck.');

// Variations: the same top and bottom with the torso angle of each style.
const varLeanStart = make(
  dipper({ sh: [56, 7], pitch: 18, flex: [0, 3, 3], legs: { flex: -4, knee: 95 } }),
  'side',
  'Forward lean, top: arms straight, torso already tipped forward, knees bent with the feet behind.',
);
const varUprightStart = make(
  dipper({ sh: [57, 2], pitch: 3, legs: { flex: -4, knee: 8 } }),
  'side',
  'Upright, top: arms straight, torso vertical, legs straight down under the body.',
);
const varLean = make(
  dipper({ sh: [27, 22], pitch: 32, flex: [0, 3, 3], pole: [-0.45, 0, -1], legs: { flex: -4, knee: 95 } }),
  'side',
  'Forward lean, bottom: torso about 30° forward, knees bent with the feet behind, elbows drifting slightly out.',
);
const varUpright = make(
  dipper({ sh: [27, 11], pitch: 9, pole: [-0.05, 0, -1], legs: { flex: -4, knee: 8 } }),
  'side',
  'Upright, bottom: torso nearly vertical, legs straight down under the body, elbows straight back.',
);

export default (): Record<string, Pose> => ({
  start,
  end,
  'too-deep-wrong': deepWrong,
  'too-deep-right': deepRight,
  'shoulders-shrugged-wrong': shrugWrong,
  'shoulders-shrugged-right': shrugRight,
  'var-forward-lean-start': varLeanStart,
  'var-forward-lean-end': varLean,
  'var-upright-start': varUprightStart,
  'var-upright-end': varUpright,
});
