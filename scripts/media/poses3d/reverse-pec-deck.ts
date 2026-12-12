import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { cross3, figure, madd3, norm3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Reverse pec deck (rear-delt fly machine). Seated facing the machine, chest against an upright chest pad, feet on the
 * floor. Each machine arm turns about a vertical axis straight above the shoulder joint, so with fixed arm elevation
 * and elbow bend the handle stays the same horizontal distance from its pivot. Arms at shoulder height (elevation
 * 86°), elbows slightly bent, palms facing each other on upright handles. Start: arms straight out in front.
 * End: arms swept out and back in line with the shoulders.
 */
const SEAT = 46;
const PIVOT_Y = 160;
const POST_Z = 62;

function sitter(o: { pitch?: number; flex?: [number, number, number]; elevate?: number; protract?: number; slide?: number; head?: number } = {}): Figure {
  const f = figure({ pelvis: [0, SEAT + 13, -4 + (o.slide ?? 0)], pitch: o.pitch ?? 2 })
    .spine({ flex: o.flex ?? [0, 0, 0] })
    .head({ flex: o.head ?? -2 })
    .shoulder('both', { elevate: o.elevate ?? 0, protract: o.protract ?? 0 });
  for (const s of ['R', 'L'] as const) {
    const sgn = s === 'R' ? -1 : 1;
    f.legTo(s, [sgn * 24, 7, 34], { foot: 'flat', toeOut: 18, pole: [sgn * 0.5, 0.4, 1] });
  }
  return f;
}
const REF = sitter();

function machine(f: Figure): Prop[] {
  const chest = REF.frame('chest');
  // Chest pad: upright, in front of the sternum.
  const padC = madd3(madd3(chest.o, chest.y, -20), chest.z, 17);
  const out: Prop[] = [
    { type: 'pad', from: [0, SEAT - 4, -18], to: [0, SEAT - 4, 18], thickness: 8, width: 32 },
    { type: 'frame', from: [0, SEAT - 8, 0], to: [0, 2, 0], width: 5 },
    { type: 'frame', from: [0, 2, -20], to: [0, 2, POST_Z + 14], width: 5 },
    { type: 'pad', from: [0, padC[1] - 24, padC[2]], to: [0, padC[1] + 18, padC[2]], thickness: 8, width: 30 },
    { type: 'frame', from: [0, padC[1] - 6, padC[2] + 4], to: [0, padC[1] - 6, POST_Z], width: 4 },
    { type: 'frame', from: [0, 2, POST_Z], to: [0, PIVOT_Y + 6, POST_Z], width: 6 },
    { type: 'stack', at: [0, 2, POST_Z + 14], h: 70 },
  ];
  for (const s of ['R', 'L'] as const) {
    const sh = REF.j(`shoulder${s}`);
    const axis: V3 = [sh[0], PIVOT_Y, sh[2]];
    const w = f.j(`wrist${s}`);
    const h = f.j(`hand${s}`);
    const grip: V3 = [(w[0] + h[0]) / 2, (w[1] + h[1]) / 2, (w[2] + h[2]) / 2];
    out.push(
      { type: 'frame', from: [0, PIVOT_Y + 6, POST_Z], to: [axis[0], PIVOT_Y + 6, axis[2]], width: 5 },
      { type: 'frame', from: axis, to: [axis[0], PIVOT_Y + 6, axis[2]], width: 5 },
      { type: 'frame', from: axis, to: [grip[0], PIVOT_Y, grip[2]], width: 4 },
      { type: 'frame', from: [grip[0], PIVOT_Y, grip[2]], to: [grip[0], grip[1] - 8, grip[2]], width: 3.5 },
    );
  }
  return out;
}

const ARM = { elev: 86, elbow: 12, rot: 0 };
/** Upright handles: palm across the forearm (horizontal), facing the other hand in front and forward when out wide. */
function palms(f: Figure): Figure {
  for (const s of ['R', 'L'] as const) {
    const d = sub3(f.j(`hand${s}`), f.j(`elbow${s}`));
    const fore = norm3([d[0], 0, d[2]]);
    f.palm(s, s === 'R' ? cross3([0, 1, 0], fore) : cross3(fore, [0, 1, 0]));
  }
  return f;
}
const make = (f: Figure, view: Pose['view'], note: string): Pose => palms(f).pose(view, { note, props: machine(f) });

const startF = sitter().arm('both', { ...ARM, plane: 92 });
const endF = sitter().arm('both', { ...ARM, plane: 0 });
const start = make(startF, 'three-quarter', 'Start: chest on the pad, arms straight out in front at shoulder height, elbows slightly bent.');
const end = make(endF, 'three-quarter', 'End: arms swept out and back in line with the shoulders, chest still on the pad.');

const offWrong = make(sitter({ pitch: -12, flex: [-12, -6, 0], slide: -4, head: 4 }).arm('both', { ...ARM, plane: 0 }), 'side', 'End: torso leaning back away from the pad, lower back arched.');
const offRight = make(endF, 'side', 'End: chest against the pad, torso still.');

const shrugWrong = make(sitter({ elevate: 26 }).arm('both', { ...ARM, plane: 0 }), 'front', 'End: arms out, shoulders raised toward the ears.');
const shrugRight = make(sitter({ elevate: -4 }).arm('both', { ...ARM, plane: 0 }), 'front', 'End: arms out, shoulders down, long neck.');

// Shoulder blades: exaggerated so it reads at phone size (the main animation keeps the shoulders still). Start: blades
// spread, the shoulders rolled about 8 cm forward; end: blades squeezed, the shoulders about 8 cm back. Seen from above,
// with a dashed line across the body at the neck (the torso line, which does not move): the shoulders start in front
// of it and finish behind it.
const TORSO_LINE: Mark[] = [{ type: 'line', from: { joint: 'neck', dx: -34 }, to: { joint: 'neck', dx: 34 }, dashed: true }];
const squeeze = (f: Figure, note: string): Pose => palms(f).pose('top', { note, props: machine(f), marks: TORSO_LINE });
const varSqueezeStart = squeeze(sitter({ protract: 26 }).arm('both', { ...ARM, plane: 94 }), 'Seen from above, start: arms out in front, shoulders rolled forward, shoulder blades spread apart around the ribs.');
const varSqueeze = squeeze(sitter({ protract: -28 }).arm('both', { ...ARM, plane: -6 }), 'Seen from above, end: arms in line with the shoulders, shoulders pulled back, shoulder blades squeezed together.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'chest-off-pad-wrong': offWrong,
  'chest-off-pad-right': offRight,
  'shrugging-wrong': shrugWrong,
  'shrugging-right': shrugRight,
  'var-blades-squeezed-start': varSqueezeStart,
  'var-blades-squeezed-end': varSqueeze,
});
