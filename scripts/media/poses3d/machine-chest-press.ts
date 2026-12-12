import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, madd3, type Figure, type V3 } from '../fk3d';

/*
 * Seated machine chest press. Seat top at 46 cm, back pad tilted ~8° back, feet flat. The handles sit on two lever
 * arms that swing from pivots above and in front of the lifter (x ±42, y 192, z 40), so a handle stays about the
 * same distance from its pivot through the press. Start: hands level with the mid chest just in front of it,
 * elbows a little below the shoulders, upper arms about 50° from the torso. End: arms straight forward at the same
 * height. The handle positions belong to the machine: mistakes that change the seat move the body, not the handles.
 */
const SEAT = 46;
const PIVOT_Y = 192;
const PIVOT_Z = 40;
const PIVOT_X = 42;

interface Body {
  /** Seat lowered by this many cm (body moves down with it). */
  drop?: number;
  flex?: [number, number, number];
  protract?: number;
  pitch?: number;
  /** Hips slid forward on the seat. */
  slide?: number;
  head?: number;
}

function body(b: Body = {}): Figure {
  const drop = b.drop ?? 0;
  const f = figure({ pelvis: [0, SEAT + 13 - drop, -6 + (b.slide ?? 0)], pitch: b.pitch ?? -8 })
    .spine({ flex: b.flex ?? [4, -2, 2] })
    .head({ flex: b.head ?? 6 })
    .shoulder('both', { protract: b.protract ?? -8 });
  for (const s of ['R', 'L'] as const) {
    const sgn = s === 'R' ? -1 : 1;
    f.legTo(s, [sgn * 20, 7, 42], { foot: 'flat', toeOut: 10, pole: [sgn * 0.3, 0.4, 1] });
  }
  return f;
}

const REF = body();
const shR = REF.j('shoulderR');
/** Handle (right wrist) positions of the machine, from the reference body. */
const H_START: V3 = [-30, shR[1] - 15, shR[2] + 22];
const H_END: V3 = [-24, shR[1] - 13, shR[2] + 57];
const H_START_VERT: V3 = [-23, shR[1] - 15, shR[2] + 24];
const mx = (v: V3): V3 => [-v[0], v[1], v[2]];

/** Wrists on right-side points (mirrored), elbows toward `pole` (right side; mirrored). */
function grip(f: Figure, at: V3, pole: V3, hand?: V3): Figure {
  f.armTo('R', at, { pole, hand });
  f.armTo('L', mx(at), { pole: mx(pole), hand: hand ? mx(hand) : undefined });
  return f;
}

function machine(f: Figure, o: { drop?: number; vertical?: boolean } = {}): Prop[] {
  const drop = o.drop ?? 0;
  const p = figure({ pelvis: [0, SEAT + 13 - drop, -6], pitch: -8 }).frame('pelvis');
  const back = (t: number): V3 => madd3(madd3(p.o, p.z, -17), p.y, t);
  const out: Prop[] = [
    // Seat (adjustable post), back pad, base, upright frame, weight stack.
    { type: 'pad', from: [0, SEAT - 4 - drop, -16], to: [0, SEAT - 4 - drop, 24], thickness: 8, width: 34 },
    { type: 'frame', from: [0, SEAT - 8 - drop, 4], to: [0, 2, 4], width: 5 },
    { type: 'pad', from: back(-4), to: back(80), thickness: 8, width: 32 },
    { type: 'frame', from: back(40), to: [0, back(40)[1], -45], width: 4 },
    { type: 'frame', from: [0, 2, -60], to: [0, 2, 40], width: 5 },
    { type: 'frame', from: [0, 2, -45], to: [0, 200, -45], width: 6 },
    { type: 'frame', from: [-PIVOT_X - 6, PIVOT_Y + 4, -45], to: [PIVOT_X + 6, PIVOT_Y + 4, -45], width: 5 },
    { type: 'stack', at: [0, 2, -62], h: 70 },
  ];
  for (const s of ['R', 'L'] as const) {
    const sgn = s === 'R' ? -1 : 1;
    const pivot: V3 = [sgn * PIVOT_X, PIVOT_Y, PIVOT_Z];
    const wrist = f.j(`wrist${s}`);
    const hand = f.j(`hand${s}`);
    const mid: V3 = [(wrist[0] + hand[0]) / 2, (wrist[1] + hand[1]) / 2, (wrist[2] + hand[2]) / 2];
    // Grip: a short bar through the hand (across, or upright for the vertical handles), then the lever to the pivot.
    const across: V3 = o.vertical ? [0, 1, 0] : [sgn, 0, 0];
    const outer = madd3(mid, across, 8);
    const inner = madd3(mid, across, o.vertical ? -8 : -6);
    const leverEnd = o.vertical ? outer : madd3(outer, [sgn, 0, 0], 4);
    out.push(
      { type: 'frame', from: inner, to: outer, width: 3.5 },
      { type: 'frame', from: leverEnd, to: pivot, width: 4 },
      { type: 'frame', from: pivot, to: [sgn * (PIVOT_X + 6), PIVOT_Y + 4, -45], width: 5 },
    );
  }
  return out;
}

const make = (f: Figure, view: Pose['view'], note: string, o: { drop?: number; vertical?: boolean; marks?: Mark[] } = {}): Pose => {
  // Horizontal handles: palms down, knuckles forward. Vertical handles: palms facing each other.
  f.palm('both', o.vertical ? 'in' : 'down');
  return f.pose(view, { note, props: machine(f, o), marks: o.marks });
};

const START_POLE: V3 = [-1, -0.6, -0.7];
const END_POLE: V3 = [-1, -0.8, 0];
const startF = grip(body(), H_START, START_POLE);
const endF = grip(body(), H_END, END_POLE);
const start = make(startF, 'side', 'Start: back and head on the pad, hands on the handles level with the mid chest, elbows a little below the shoulders.');
const end = make(endF, 'side', 'End: arms pressed straight forward at mid-chest height, elbows not locked hard, back still on the pad.');

// Seat too low: same handles, body 15 cm lower, so the hands are at neck height and the elbows at shoulder height.
const lowF = grip(body({ drop: 15 }), H_START, [-1, 0.1, -0.7]);
const highWrong = make(lowF, 'side', 'Start with the seat too low: hands at neck height, elbows level with the shoulders.', { drop: 15 });
const highRight = make(startF, 'side', 'Start with the seat set right: hands level with the mid chest, elbows a little below the shoulders.');

// Shoulders rolling forward at the end: shoulder blades off the pad, upper back rounded.
const rollF = body({ flex: [4, 10, 18], protract: 24, head: -10 });
const rollWrong = make(grip(rollF, [H_END[0], H_END[1] - 1, H_END[2] + 10], END_POLE), 'side', 'End: shoulders rolled forward off the pad, upper back rounded.');
const rollRight = make(endF, 'side', 'End: arms straight, shoulder blades still against the pad, chest up.');

// Back off the pad mid-press: hips slid forward, lower back arched, chest pushed up.
const H_MID: V3 = [-27, H_START[1] + 1, (H_START[2] + H_END[2]) / 2];
const archF = body({ slide: 9, pitch: -4, flex: [-14, -12, 2], head: 0 });
const archWrong = make(grip(archF, H_MID, END_POLE), 'side', 'Mid-press: hips slid forward, lower back arched away from the pad, chest pushed up.');
const archRight = make(grip(body(), H_MID, END_POLE), 'side', 'Mid-press: hips back on the seat, upper back against the pad, neutral spine.');

// Variations.
// Seat lower: same machine handles, body 11 cm lower (the "too low" mistake drops 15). The hands start just under the
// collarbones and finish at shoulder height (the main ends about 13 cm below it), so the arms press forward and
// slightly up; the elbows stay below the hands (in the mistake they rise level with the shoulders). A dashed line at
// shoulder height shows where the hands end.
const SEAT_LOW = 11;
const SHOULDER_LINE: Mark[] = [
  { type: 'line', from: { joint: 'shoulderR', dz: -12 }, to: { joint: 'shoulderR', dz: 72 }, dashed: true },
];
const seatLowF = grip(body({ drop: SEAT_LOW }), H_START, [-1, -0.7, -0.7]);
const varSeatLow = make(seatLowF, 'side', 'Seat lower, start: hands just under the collarbones, elbows below the hands.', { drop: SEAT_LOW, marks: SHOULDER_LINE });
const varSeatLowEnd = make(grip(body({ drop: SEAT_LOW }), H_END, END_POLE), 'side', 'Seat lower, end: arms pressed forward and slightly up, hands at shoulder height, back on the pad.', {
  drop: SEAT_LOW,
  marks: SHOULDER_LINE,
});
const vertF = grip(body(), H_START_VERT, [-0.45, -1, -0.5], [0, 0.3, 1]);
const varVertical = make(vertF, 'three-quarter', 'Vertical handles, start: palms facing each other, elbows closer to the sides (about 30°).', { vertical: true });
const H_END_VERT: V3 = [-21, shR[1] - 13, shR[2] + 56];
const varVerticalEnd = make(grip(body(), H_END_VERT, [-0.45, -1, -0.1], [0, 0.1, 1]), 'three-quarter', 'Vertical handles, end: arms pressed straight forward, palms still facing each other.', {
  vertical: true,
});

export default (): Record<string, Pose> => ({
  start,
  end,
  'handles-too-high-wrong': highWrong,
  'handles-too-high-right': highRight,
  'shoulders-rolling-forward-wrong': rollWrong,
  'shoulders-rolling-forward-right': rollRight,
  'back-off-pad-wrong': archWrong,
  'back-off-pad-right': archRight,
  'var-seat-low-start': varSeatLow,
  'var-seat-low-end': varSeatLowEnd,
  'var-vertical-handles-start': varVertical,
  'var-vertical-handles-end': varVerticalEnd,
});
