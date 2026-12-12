import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, madd3, norm3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Machine lateral raise (seated, back to the pad). Each machine arm pivots about a front-to-back axis that should
 * line up with the shoulder joint; a round pad presses on the outside of the upper arm just above the elbow, and the
 * hands rest lightly on short handles. Elbows bent ~90°, forearms pointing forward. Start: upper arms at the sides.
 * End: upper arms out to the sides at shoulder height. Pivots sit 26 cm in front of the shoulder joints, carried by
 * an upright frame; the lever runs from the pivot to the arm pad.
 */
const SEAT = 46;
const PIVOT_Z = -22;
const POST_Z = -40;

function sitter(o: { drop?: number; elevate?: number; head?: { side?: number } } = {}): Figure {
  const f = figure({ pelvis: [0, SEAT + 13 - (o.drop ?? 0), -5], pitch: -5 })
    .spine({ flex: [2, 0, 0] })
    .head({ flex: 3, ...(o.head ?? {}) })
    .shoulder('both', { elevate: o.elevate ?? 0 });
  for (const s of ['R', 'L'] as const) {
    const sgn = s === 'R' ? -1 : 1;
    f.legTo(s, [sgn * 20, 7, 42], { foot: 'flat', toeOut: 10, pole: [sgn * 0.3, 0.4, 1] });
  }
  // Hands resting on the short upright handles, forearms forward: palms facing in, thumbs up.
  f.palm('both', 'in');
  return f;
}
const REF = sitter();
const PIVOTS: Record<'R' | 'L', V3> = {
  R: [REF.j('shoulderR')[0], REF.j('shoulderR')[1], REF.j('shoulderR')[2] + PIVOT_Z],
  L: [REF.j('shoulderL')[0], REF.j('shoulderL')[1], REF.j('shoulderL')[2] + PIVOT_Z],
};

/** Arm pad on the outside of the upper arm, 80% of the way to the elbow. */
function padAt(f: Figure, s: 'R' | 'L'): V3 {
  const sh = f.j(`shoulder${s}`);
  const el = f.j(`elbow${s}`);
  const bone = norm3(sub3(el, sh));
  // Outward from the body's midline, square to the bone.
  const outward: V3 = [s === 'R' ? -1 : 1, 0, 0];
  const up: V3 = [0, 1, 0];
  const raw = madd3(madd3([0, 0, 0], outward, 1), up, 1);
  const k = raw[0] * bone[0] + raw[1] * bone[1] + raw[2] * bone[2];
  const off = norm3(sub3(raw, [bone[0] * k, bone[1] * k, bone[2] * k]));
  return madd3(madd3(sh, bone, 26), off, 7);
}

function machine(f: Figure, o: { drop?: number; arms?: ('R' | 'L')[] } = {}): Prop[] {
  const drop = o.drop ?? 0;
  const p = figure({ pelvis: [0, SEAT + 13 - drop, -5], pitch: -5 }).frame('pelvis');
  const back = (t: number): V3 => madd3(madd3(p.o, p.z, -16), p.y, t);
  const out: Prop[] = [
    { type: 'pad', from: [0, SEAT - 4 - drop, -16], to: [0, SEAT - 4 - drop, 22], thickness: 8, width: 34 },
    { type: 'frame', from: [0, SEAT - 8 - drop, 4], to: [0, 2, 4], width: 5 },
    { type: 'pad', from: back(-4), to: back(66), thickness: 8, width: 30 },
    { type: 'frame', from: back(30), to: [0, back(30)[1], -38], width: 4 },
    { type: 'frame', from: [0, 2, -60], to: [0, 2, 30], width: 5 },
    { type: 'frame', from: [0, 2, POST_Z], to: [0, PIVOTS.R[1] + 8, POST_Z], width: 6 },
    { type: 'frame', from: [PIVOTS.R[0], PIVOTS.R[1] + 8, POST_Z], to: [PIVOTS.L[0], PIVOTS.L[1] + 8, POST_Z], width: 5 },
    { type: 'stack', at: [0, 2, -58], h: 60 },
  ];
  for (const s of ['R', 'L'] as const) {
    const pv = PIVOTS[s];
    out.push(
      { type: 'frame', from: [pv[0], pv[1] + 8, POST_Z], to: [pv[0], pv[1], POST_Z], width: 5 },
      { type: 'frame', from: [pv[0], pv[1], POST_Z], to: pv, width: 4 },
      { type: 'roller', at: pv, r: 5, axis: [0, 0, 1], length: 8 },
    );
    if (!(o.arms ?? ['R', 'L']).includes(s)) continue;
    const pad = padAt(f, s);
    const front: V3 = [pad[0], pad[1], pv[2]];
    out.push(
      { type: 'frame', from: pv, to: front, width: 4 },
      { type: 'frame', from: front, to: pad, width: 3.5 },
      { type: 'roller', at: pad, r: 5, axis: [0, 0, 1], length: 20 },
      { type: 'frame', from: { joint: `hand${s}`, dy: -6 }, to: { joint: `hand${s}`, dy: 6 }, width: 3 },
    );
  }
  return out;
}

const DOWN = { elev: 10, plane: 8, elbow: 90, rot: 0 };
const UP = { elev: 90, plane: 8, elbow: 90, rot: 0 };
const make = (f: Figure, view: Pose['view'], note: string, o: { drop?: number; arms?: ('R' | 'L')[] } = {}): Pose => f.pose(view, { note, props: machine(f, o) });

const startF = sitter().arm('both', DOWN);
const endF = sitter().arm('both', UP);
const start = make(startF, 'front', 'Start: seated tall, upper arms at the sides against the pads, elbows bent about 90°, shoulders level with the pivots.');
const end = make(endF, 'front', 'Top: upper arms raised out to the sides to shoulder height, elbows still bent, shoulders down.');

// Seat too low: the pivots sit well above the shoulders, so the pads push the arms up past shoulder height. Side view,
// where the pivot and the shoulder joint are both visible; the shoulders stay level here (hiking them is the separate
// shrugging mistake). A dashed line runs forward from the right pivot at its height: through the shoulder joint when
// the seat is right, well above it when the seat is too low.
const PIVOT_MARKS: Mark[] = [
  { type: 'line', from: [PIVOTS.R[0], PIVOTS.R[1], PIVOTS.R[2] - 4], to: [PIVOTS.R[0], PIVOTS.R[1], PIVOTS.R[2] + 46], dashed: true },
  { type: 'label', at: [PIVOTS.R[0], PIVOTS.R[1] + 9, PIVOTS.R[2] - 10], text: 'pivot', anchor: 'middle' },
];
const lowF = sitter({ drop: 11 }).arm('both', { elev: 104, plane: 8, elbow: 90, rot: 0 });
const pivotWrong = lowF.pose('side', {
  note: 'Seat too low: the pivots sit well above the shoulder joints, so the pads push the arms up at an awkward angle.',
  props: machine(lowF, { drop: 11 }),
  marks: PIVOT_MARKS,
});
const pivotRight = endF.pose('side', {
  note: 'Seat set so the pivots are level with the shoulder joints: arms at shoulder height, shoulders down.',
  props: machine(endF),
  marks: PIVOT_MARKS,
});

const shrugWrong = make(sitter({ elevate: 26 }).arm('both', UP), 'front', 'Top: both shoulders hiked up toward the ears, neck shortened.');
const shrugRight = make(sitter({ elevate: -4 }).arm('both', UP), 'front', 'Top: shoulders down, upper arms at shoulder height.');

const oneF = sitter().arm('R', UP).arm('L', DOWN);
const varOne = make(oneF, 'front', 'One arm, top: right arm raised to shoulder height, left arm resting at the side against its pad.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'pivot-misaligned-wrong': pivotWrong,
  'pivot-misaligned-right': pivotRight,
  'shrugging-wrong': shrugWrong,
  'shrugging-right': shrugRight,
  'var-one-arm-end': varOne,
});
