import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, mul3, norm3, reject3, rotate3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Dumbbell lateral raise, standing, elbows softly bent, arms raised in the scapular plane (about 25-30° in front of
 * straight out). Neutral grip at the bottom, palms down and thumbs level at the top. Dumbbell handles stay level and
 * point the way the forearm's thumb side faces (front to back at the top).
 */

const ANKLE_R: V3 = [-11, 7, 0];
const ANKLE_L: V3 = [11, 7, 0];

/** Handle direction: perpendicular to the forearm, as level as possible, pointing forward. Thumbs down tips it. */
function handle(f: Figure, side: 'R' | 'L', thumbDown = 0): V3 {
  const fore = norm3(sub3(f.j(`hand${side}`), f.j(`elbow${side}`)));
  const level = norm3(reject3([0, 0, 1], fore));
  if (!thumbDown) return level;
  // Turn about the forearm so the front end of the dumbbell drops.
  const a = rotate3(level, fore, (thumbDown * Math.PI) / 180);
  const b = rotate3(level, fore, (-thumbDown * Math.PI) / 180);
  return a[1] < b[1] ? a : b;
}
function dumbbells(f: Figure, thumbDown = 0): Prop[] {
  return (['R', 'L'] as const).map((s) => ({ type: 'dumbbell', at: { mid: [`wrist${s}`, `hand${s}`] }, axis: handle(f, s, thumbDown) }) as Prop);
}

/** Standing lifter: soft knees, slight forward lean from the hips, feet hip-width. */
function standing(arms: { elev: number; plane: number; elbow: number; rot?: number }, o: { pitch?: number; flex?: number; pelvis?: V3; head?: number } = {}): Figure {
  return figure({ pelvis: o.pelvis ?? [0, 92.6, -0.5], pitch: o.pitch ?? 4 })
    .spine({ flex: o.flex ?? 3 })
    .head({ flex: o.head ?? -6 })
    .arm('both', arms)
    .legTo('R', ANKLE_R, { foot: 'flat' })
    .legTo('L', ANKLE_L, { foot: 'flat' });
}

const DOWN = { elev: 9, plane: 25, elbow: 14, rot: -5 };
const TOP = { elev: 86, plane: 28, elbow: 14, rot: 22 };
const HALF = { elev: 48, plane: 28, elbow: 16, rot: 15 };

function make(f: Figure, view: Pose['view'], note: string, extra: { props?: Prop[]; marks?: Mark[] } = {}): Pose {
  return f.pose(view, { note, props: [...dumbbells(f), ...(extra.props ?? [])], marks: extra.marks });
}

const startF = standing(DOWN);
const endF = standing(TOP);
const start = make(startF, 'front', 'Start: dumbbells at the sides, palms in, elbows softly bent, standing tall with a slight forward lean.');
const end = make(endF, 'front', 'Top: arms at shoulder height, about 30° in front of straight out (scapular plane), elbows soft, thumbs level.');

// ---- swinging: leaning back with bent knees to heave the weights vs a still torso (side view).
const heaveF = figure({ pelvis: [0, 87, -4], pitch: -11 })
  .spine({ flex: [-8, -9, -6] })
  .head({ flex: 4 })
  .arm('both', HALF)
  .legTo('R', ANKLE_R, { foot: 'flat' })
  .legTo('L', ANKLE_L, { foot: 'flat' });
const swingWrong = make(heaveF, 'side', 'Torso leaning back with the knees bent, heaving the dumbbells up.');
const swingRight = make(standing(HALF), 'side', 'Torso still with a slight forward lean, soft knees, only the arms moving.');

// ---- thumbs down at the top (front view): the upper arm turned in, the dumbbell's front end tipping down.
const label = (text: string): Mark[] => [{ type: 'label', at: { joint: 'handR', dy: 13 }, text, anchor: 'middle' }];
const thumbsF = standing({ ...TOP, rot: 75 });
const thumbsWrong: Pose = thumbsF.pose('front', {
  note: 'Top: upper arms turned in, thumbs pointing down (the front of each dumbbell lower than the back).',
  props: dumbbells(thumbsF, 55),
  marks: label('thumb down'),
});
const thumbsRight: Pose = endF.pose('front', {
  note: 'Top: thumbs level, arms a little in front of the body.',
  props: dumbbells(endF),
  marks: label('thumb level'),
});

// ---- variations ------------------------------------------------------------------------------
// Arm path, seen from above: straight out to the side (0°) vs the scapular plane (about 30° forward).
const sideF = standing({ ...TOP, plane: 0 });
const varSide = make(sideF, 'top', 'Top of the lift seen from above: arms straight out to the sides, in line with the shoulders.');
const scapF = standing({ ...TOP, plane: 30 });
const varScap = make(scapF, 'top', 'Top of the lift seen from above: arms about 30° in front of straight out (scapular plane).');

// Seated on the end of a flat bench (pad top at 44 cm), feet flat, arms at shoulder height.
const BENCH: Prop[] = [
  { type: 'pad', from: [0, 40, -42], to: [0, 40, 16], thickness: 8, width: 28 },
  { type: 'frame', from: [0, 36, -30], to: [0, 0, -30], width: 3 },
  { type: 'frame', from: [0, 36, 4], to: [0, 0, 4], width: 3 },
];
const seatedF = figure({ pelvis: [0, 53, -6], pitch: 3 })
  .spine({ flex: 3 })
  .head({ flex: -6 })
  .arm('both', TOP)
  .legTo('R', [-15, 7, 38], { foot: 'flat', toeOut: 12 })
  .legTo('L', [15, 7, 38], { foot: 'flat', toeOut: 12 });
const varSeated = make(seatedF, 'front', 'Top of the lift, sitting upright on the end of a flat bench, feet flat.', { props: BENCH });

// Leaning away: the post is on the figure's left. Feet close together about 25-30 cm to the right of the post, left hand
// gripping the post at about hip height with a straight arm, and the whole body hanging away from it: straight from feet
// to head, tilted 15° to the figure's right (head farther from the post than the feet). The right arm is raised ~102° from
// the torso, which leaves it about level with the floor.
const TILT = 15;
const POST = 31;
const leanF = figure({ pelvis: [-22.2, 88.8, 0], roll: TILT })
  .head({ flex: -6 })
  .arm('R', { elev: 102, plane: 25, elbow: 14, rot: 22 })
  .legTo('R', [1, 7, 0], { foot: 'flat', toeOut: 6, pole: [-1, 0, 0.5] })
  .legTo('L', [8, 7, 0], { foot: 'flat', toeOut: 6, pole: [-1, 0, 0.5] });
const shL = leanF.j('shoulderL');
const gripDir = norm3([POST - 3 - shL[0], -44, 2]);
const grip: V3 = [shL[0] + gripDir[0] * 58.8, shL[1] + gripDir[1] * 58.8, shL[2] + gripDir[2] * 58.8];
leanF.armTo('L', grip, { pole: [0, -1, -1], hand: [0.3, -0.2, 1] });
const varLean: Pose = leanF.pose('front', {
  note: 'One arm at a time: left hand holding an upright post with a straight arm, the whole body hanging away from it (tilted about 15° toward the working arm), right arm raised about level with the floor.',
  props: [
    { type: 'frame', from: [POST, 0, grip[2]], to: [POST, 200, grip[2]], width: 6 },
    { type: 'box', at: [POST, 0, grip[2]], size: [30, 3, 30] },
    { type: 'dumbbell', at: { mid: ['wristR', 'handR'] }, axis: handle(leanF, 'R') },
  ],
});
void mul3;

export default (): Record<string, Pose> => ({
  start,
  end,
  'swinging-wrong': swingWrong,
  'swinging-right': swingRight,
  'thumbs-down-wrong': thumbsWrong,
  'thumbs-down-right': thumbsRight,
  'var-side-plane': varSide,
  'var-scapular-plane': varScap,
  'var-seated': varSeated,
  'var-leaning-away': varLean,
});
