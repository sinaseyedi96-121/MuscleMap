import type { Pose, Prop } from '../../../src/schema/pose';
import { cross3, figure, madd3, norm3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Pec deck (machine fly) with handles. Seated upright, back on the pad, feet flat. Each machine arm turns about a
 * vertical axis straight above the shoulder joint, so with a fixed arm elevation and elbow bend the handle stays the
 * same horizontal distance from its pivot. Arms at about chest height (elevation 78°), elbows bent ~20°.
 * Start: hands level with the body or slightly behind (plane −5°). End: hands meet in front of the chest.
 */
const SEAT = 46;
const PIVOT_Y = 182;

function sitter(o: { drop?: number; protract?: number; flex?: [number, number, number]; head?: number } = {}): Figure {
  const f = figure({ pelvis: [0, SEAT + 13 - (o.drop ?? 0), -6], pitch: -4 })
    .spine({ flex: o.flex ?? [3, 0, 1] })
    .head({ flex: o.head ?? 4 })
    .shoulder('both', { protract: o.protract ?? -8 });
  for (const s of ['R', 'L'] as const) {
    const sgn = s === 'R' ? -1 : 1;
    f.legTo(s, [sgn * 20, 7, 40], { foot: 'flat', toeOut: 10, pole: [sgn * 0.3, 0.4, 1] });
  }
  return f;
}

/** Machine: seat, back pad, frame, stack; each arm = vertical post through the handle up to the pivot, beam to the axis. */
function machine(f: Figure, o: { drop?: number; pads?: boolean } = {}): Prop[] {
  const drop = o.drop ?? 0;
  const p = figure({ pelvis: [0, SEAT + 13 - drop, -6], pitch: -4 }).frame('pelvis');
  const back = (t: number): V3 => madd3(madd3(p.o, p.z, -17), p.y, t);
  const ref = sitter();
  const out: Prop[] = [
    { type: 'pad', from: [0, SEAT - 4 - drop, -16], to: [0, SEAT - 4 - drop, 24], thickness: 8, width: 34 },
    { type: 'frame', from: [0, SEAT - 8 - drop, 4], to: [0, 2, 4], width: 5 },
    { type: 'pad', from: back(-4), to: back(84), thickness: 8, width: 30 },
    { type: 'frame', from: back(40), to: [0, back(40)[1], -42], width: 4 },
    { type: 'frame', from: [0, 2, -60], to: [0, 2, 40], width: 5 },
    { type: 'frame', from: [0, 2, -42], to: [0, PIVOT_Y + 6, -42], width: 6 },
    { type: 'stack', at: [0, 2, -60], h: 70 },
  ];
  for (const s of ['R', 'L'] as const) {
    const sh = ref.j(`shoulder${s}`);
    const axis: V3 = [sh[0], PIVOT_Y, sh[2]];
    const w = f.j(`wrist${s}`);
    const h = f.j(`hand${s}`);
    const grip: V3 = [(w[0] + h[0]) / 2, (w[1] + h[1]) / 2, (w[2] + h[2]) / 2];
    out.push({ type: 'frame', from: [axis[0], PIVOT_Y + 6, -42], to: [axis[0], PIVOT_Y + 6, axis[2]], width: 5 });
    if (o.pads) {
      // Upright forearm pad in front of each forearm, carried by a beam from the pivot.
      const e = f.j(`elbow${s}`);
      const top: V3 = [grip[0], grip[1] + 6, grip[2] + 6];
      out.push(
        { type: 'pad', from: [e[0], e[1] - 4, e[2] + 6], to: top, thickness: 6, width: 13, widthAxis: [1, 0, 0] },
        { type: 'frame', from: [top[0], top[1] + 2, top[2]], to: [top[0], PIVOT_Y, top[2]], width: 3.5 },
        { type: 'frame', from: [top[0], PIVOT_Y, top[2]], to: axis, width: 4 },
      );
    } else {
      out.push(
        { type: 'frame', from: [grip[0], grip[1] - 8, grip[2]], to: [grip[0], PIVOT_Y, grip[2]], width: 3.5 },
        { type: 'frame', from: [grip[0], PIVOT_Y, grip[2]], to: axis, width: 4 },
      );
    }
    out.push({ type: 'frame', from: axis, to: [axis[0], PIVOT_Y + 6, axis[2]], width: 5 });
  }
  return out;
}

const ARM = { elev: 78, elbow: 20, rot: -10 };
/**
 * Palms. Upright handles: the palm faces the way the hand sweeps (horizontal, across the forearm: forward at the start,
 * toward the other hand at the end). Elbow pads: the palm faces forward, toward the pad in front of the forearm.
 */
function palms(f: Figure, pads?: boolean): void {
  if (pads) {
    f.palm('both', 'forward');
    return;
  }
  for (const s of ['R', 'L'] as const) {
    const d = sub3(f.j(`hand${s}`), f.j(`elbow${s}`));
    const fore = norm3([d[0], 0, d[2]]);
    f.palm(s, s === 'R' ? cross3([0, 1, 0], fore) : cross3(fore, [0, 1, 0]));
  }
}
const make = (f: Figure, view: Pose['view'], note: string, o: { drop?: number; pads?: boolean } = {}): Pose => {
  palms(f, o.pads);
  return f.pose(view, { note, props: machine(f, o) });
};

const startF = sitter().arm('both', { ...ARM, plane: -5 });
const endF = sitter().arm('both', { ...ARM, plane: 105 });
const start = make(startF, 'top', 'Start seen from above: arms out to the sides at chest height, hands level with the body, elbows slightly bent.');
const end = make(endF, 'top', 'End seen from above: hands meet in front of the chest, the same slight elbow bend, shoulders on the pad.');

const backWrong = make(sitter().arm('both', { ...ARM, plane: -38 }), 'top', 'Start seen from above: hands far behind the body, chest stretched hard.');
const backRight = make(startF, 'top', 'Start seen from above: hands level with the body or slightly behind it.');

const rollWrong = make(
  sitter({ protract: 24, flex: [3, 8, 16], head: -8 }).arm('both', { ...ARM, plane: 105 }),
  'side',
  'End: hands together, shoulders rolled forward off the pad, upper back rounded.',
);
const rollRight = make(endF, 'side', 'End: hands together, shoulder blades back against the pad, chest up.');

// Variations.
const varHigh = make(sitter({ drop: 8 }).arm('both', { elev: 90, plane: -5, elbow: 20, rot: -10 }), 'three-quarter', 'Seat lower, start: arms at shoulder height, upper arms about 90° from the torso.', {
  drop: 8,
});
const varHighEnd = make(sitter({ drop: 8 }).arm('both', { elev: 90, plane: 105, elbow: 20, rot: -10 }), 'three-quarter', 'Seat lower, end: hands meet in front of the shoulders, arms at shoulder height.', {
  drop: 8,
});
const varPadsStart = make(sitter().arm('both', { elev: 86, plane: -5, elbow: 90, rot: -90 }), 'three-quarter', 'Elbow pads, start: elbows bent 90° out to the sides, forearms upright against the pads.', {
  pads: true,
});
const varPads = make(sitter().arm('both', { elev: 86, plane: 96, elbow: 90, rot: 0 }), 'three-quarter', 'Elbow pads, end: elbows bent 90°, forearms upright against the pads, upper arms at shoulder height.', {
  pads: true,
});

export default (): Record<string, Pose> => ({
  start,
  end,
  'start-too-far-back-wrong': backWrong,
  'start-too-far-back-right': backRight,
  'shoulders-rolling-forward-wrong': rollWrong,
  'shoulders-rolling-forward-right': rollRight,
  'var-hands-shoulder-height-start': varHigh,
  'var-hands-shoulder-height-end': varHighEnd,
  'var-elbow-pads-start': varPadsStart,
  'var-elbow-pads-end': varPads,
});
