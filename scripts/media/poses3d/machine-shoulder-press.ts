import type { Pose, Prop } from '../../../src/schema/pose';
import { figure, madd3, type Figure, type V3 } from '../fk3d';

/*
 * Seated machine shoulder press. Back pad near vertical (~8° back), feet flat. The handles sit on two levers that
 * pivot behind the back pad (x ±30, y 134.5, z −50), so each handle travels on an arc of radius ~61 cm from about
 * shoulder height (start) to overhead (end). Handles belong to the machine: a seat set wrong moves the body.
 * Start: hands about level with the shoulders, elbows under the hands and slightly in front of the torso, palms
 * forward. End: arms straight overhead, hands a little in front of the head.
 */
const SEAT = 46;
const PIVOT: V3 = [-30, 134.5, -50];
const R_LEVER = 61;

function sitter(o: { rise?: number; flex?: [number, number, number]; pitch?: number; slide?: number; head?: number } = {}): Figure {
  const f = figure({ pelvis: [0, SEAT + 13 + (o.rise ?? 0), -5 + (o.slide ?? 0)], pitch: o.pitch ?? -8 })
    .spine({ flex: o.flex ?? [3, 0, 0] })
    .head({ flex: o.head ?? 5 });
  for (const s of ['R', 'L'] as const) {
    const sgn = s === 'R' ? -1 : 1;
    f.legTo(s, [sgn * 21, 7, 44], { foot: 'flat', toeOut: 10, pole: [sgn * 0.3, 0.4, 1] });
  }
  return f;
}

/** Handle (right side) on the lever arc at angle `deg` above the pivot's horizontal (toward the front). */
function handle(deg: number): V3 {
  const a = (deg * Math.PI) / 180;
  return [PIVOT[0], PIVOT[1] + R_LEVER * Math.sin(a), PIVOT[2] + R_LEVER * Math.cos(a)];
}
const H_START = handle(-24);
const H_MID = handle(4);
const H_END = handle(30);
const mx = (v: V3): V3 => [-v[0], v[1], v[2]];

function grip(f: Figure, at: V3, pole: V3, hand: V3 = [0, 1, 0]): Figure {
  f.armTo('R', at, { pole, hand });
  f.armTo('L', mx(at), { pole: mx(pole), hand: mx(hand) });
  return f;
}

function machine(f: Figure, o: { rise?: number; vertical?: boolean } = {}): Prop[] {
  const rise = o.rise ?? 0;
  const p = figure({ pelvis: [0, SEAT + 13 + rise, -5], pitch: -8 }).frame('pelvis');
  const back = (t: number): V3 => madd3(madd3(p.o, p.z, -16), p.y, t);
  const fixed = figure({ pelvis: [0, SEAT + 13, -5], pitch: -8 }).frame('pelvis');
  const backFixed = (t: number): V3 => madd3(madd3(fixed.o, fixed.z, -16), fixed.y, t);
  const out: Prop[] = [
    { type: 'pad', from: [0, SEAT - 4 + rise, -16], to: [0, SEAT - 4 + rise, 22], thickness: 8, width: 34 },
    { type: 'frame', from: [0, SEAT - 8 + rise, 4], to: [0, 2, 4], width: 5 },
    { type: 'pad', from: back(-4), to: back(78), thickness: 8, width: 30 },
    { type: 'frame', from: backFixed(35), to: [0, backFixed(35)[1], PIVOT[2]], width: 4 },
    { type: 'frame', from: [0, 2, PIVOT[2] - 14], to: [0, 2, 30], width: 5 },
    { type: 'frame', from: [0, 2, PIVOT[2]], to: [0, PIVOT[1] + 6, PIVOT[2]], width: 6 },
    { type: 'frame', from: [PIVOT[0] - 4, PIVOT[1], PIVOT[2]], to: [-PIVOT[0] + 4, PIVOT[1], PIVOT[2]], width: 5 },
    { type: 'stack', at: [0, 2, PIVOT[2] - 16], h: 70 },
  ];
  for (const s of ['R', 'L'] as const) {
    const sgn = s === 'R' ? -1 : 1;
    const w = f.j(`wrist${s}`);
    const h = f.j(`hand${s}`);
    const mid: V3 = [(w[0] + h[0]) / 2, (w[1] + h[1]) / 2, (w[2] + h[2]) / 2];
    const pv: V3 = [sgn * Math.abs(PIVOT[0]) + sgn * 6, PIVOT[1], PIVOT[2]];
    // Grip bar (across, or upright for the neutral handles), then the lever from its outer end to the pivot.
    const across: V3 = o.vertical ? [0, 0, 1] : [sgn, 0, 0];
    const outer = madd3(mid, across, 7);
    const inner = madd3(mid, across, -7);
    const elbowOut: V3 = o.vertical ? [sgn * 7 + mid[0], mid[1], mid[2] + 7] : madd3(outer, [sgn, 0, 0], 4);
    out.push(
      { type: 'frame', from: inner, to: outer, width: 3.5 },
      { type: 'frame', from: o.vertical ? outer : outer, to: elbowOut, width: 3.5 },
      { type: 'frame', from: elbowOut, to: pv, width: 4 },
    );
  }
  return out;
}
const make = (f: Figure, view: Pose['view'], note: string, o: { rise?: number; vertical?: boolean } = {}): Pose => {
  // Horizontal handles: palms forward. Front-to-back (neutral) handles: palms facing each other.
  f.palm('both', o.vertical ? 'in' : 'forward');
  return f.pose(view, { note, props: machine(f, o) });
};

const POLE_START: V3 = [-0.8, -1, 0.35];
const startF = grip(sitter(), H_START, POLE_START);
const endF = grip(sitter({ head: 3 }), H_END, [-1, -0.3, 0.2]);
const start = make(startF, 'side', 'Start: back on the pad, hands about level with the shoulders, elbows under the hands and slightly in front of the body.');
const end = make(endF, 'side', 'Top: arms pressed straight overhead, hands a little in front of the head, lower back still on the pad.');

// Arching off the pad mid-press.
const archWrong = make(
  grip(sitter({ slide: 8, flex: [9.6, -28.3, 12.5], head: 11 }), H_MID, [-1, -0.6, 0.3]),
  'side',
  'Mid-press: hips slid forward and lower back arched away from the pad, chest pushed up; the upper back stays on the pad.',
);
const archRight = make(grip(sitter(), H_MID, [-1, -0.6, 0.3]), 'side', 'Mid-press: lower back on the pad, ribs down.');

// Seat too high: hands start well below the shoulders, elbows dropped down and behind the torso.
const highF = grip(sitter({ rise: 16 }), H_START, [-0.6, -1, -0.6]);
const lowWrong = make(highF, 'side', 'Start with the seat too high: hands around the upper chest, elbows dropped far down and behind the torso.', { rise: 16 });
const lowRight = make(startF, 'side', 'Start with the seat set right: hands about level with the shoulders, elbows under the hands.');

// Palms facing (vertical handles), start: elbows forward in front of the torso.
const neutralAt: V3 = [H_START[0] + 8, H_START[1], H_START[2] + 2];
const varPalms = make(grip(sitter(), neutralAt, [-0.25, -1, 0.8], [0, 1, 0]), 'three-quarter', 'Palms facing each other, start: vertical handles, elbows forward in front of the torso rather than out to the sides.', {
  vertical: true,
});
const varPalmsEnd = make(grip(sitter({ head: 3 }), [H_END[0] + 6, H_END[1], H_END[2]], [-0.6, -0.4, 0.5], [0, 1, 0]), 'three-quarter', 'Palms facing each other, top: arms pressed straight overhead on the vertical handles.', {
  vertical: true,
});

export default (): Record<string, Pose> => ({
  start,
  end,
  'arching-back-wrong': archWrong,
  'arching-back-right': archRight,
  'start-too-low-wrong': lowWrong,
  'start-too-low-right': lowRight,
  'var-palms-facing-start': varPalms,
  'var-palms-facing-end': varPalmsEnd,
});
