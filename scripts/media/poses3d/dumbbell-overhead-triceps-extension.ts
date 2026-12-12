import type { Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure, type V3 } from '../fk3d';

/*
 * Seated dumbbell overhead triceps extension. Bench with an upright back pad (seat top y = 46, pad up to the shoulder
 * blades so the arms can go behind the head), feet flat. One dumbbell held upright in both hands under the top plate.
 * Top: arms straight overhead, upper arms close to the head, elbows forward. Bottom (stretch): upper arms still
 * vertical beside the head, elbows bent ~110°, dumbbell behind the head.
 */
const sides = ['R', 'L'] as const;
const sg = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);
const BENCH: Prop[] = [
  { type: 'pad', from: [0, 42, -18], to: [0, 42, 22], thickness: 8, width: 32 },
  { type: 'pad', from: [0, 48, -19], to: [0, 112, -21], thickness: 8, width: 30, widthAxis: [1, 0, 0] },
  { type: 'frame', from: [0, 38, 14], to: [0, 0, 14], width: 3 },
  { type: 'frame', from: [0, 60, -26], to: [0, 0, -26], width: 3 },
];

type Arms = (f: Figure) => void;
/** Wrists `out` cm either side of the middle at `y`/`z`; elbows toward `pole` (x mirrored). */
const hold = (y: number, z: number, pole: V3, out = 3.5): Arms => (f) => {
  for (const s of sides) f.armTo(s, [sg(s) * out, y, z], { pole: [sg(s) * pole[0], pole[1], pole[2]], hand: [-sg(s) * 0.3, 0.9, z < 0 ? -0.3 : 0.1] });
};
const TOP = hold(160, 2, [0.2, 0, 1]);
const BOTTOM = hold(127, -21, [0.25, 1, 0.35]);
const FLARED = hold(131, -17, [1, 0.75, -0.1]);

function seated(arms: Arms, o: { pitch?: number; flex?: [number, number, number]; head?: number; pelvis?: V3 } = {}): Figure {
  const f = figure({ pelvis: o.pelvis ?? [0, 54, -6], pitch: o.pitch ?? 0 })
    .spine({ flex: o.flex ?? [0, 0, 1] })
    .head({ flex: o.head ?? 4 })
    .shoulder('both', { elevate: 10 });
  for (const s of sides) f.legTo(s, [sg(s) * 16, 7, 38], { foot: 'flat', toeOut: 10 });
  arms(f);
  return f;
}
function standing(arms: Arms): Figure {
  const f = figure({ pelvis: [0, 92.8, 0], pitch: 0 })
    .spine({ flex: [0, 0, 1] })
    .head({ flex: 4 })
    .shoulder('both', { elevate: 10 })
    .legTo('R', [-11, 7, 0], { foot: 'flat' })
    .legTo('L', [11, 7, 0], { foot: 'flat' });
  arms(f);
  return f;
}
/** One dumbbell, upright, hanging from both palms (centre ~9 cm below the hands). */
const DB: Prop = { type: 'dumbbell', at: { mid: ['handR', 'handL'], dy: -8 }, axis: [0, 1, 0] };
const pose = (f: Figure, view: Pose['view'], note: string, bench = true): Pose => f.pose(view, { note, props: [...(bench ? BENCH : []), DB] });

const topF = seated(TOP);
const botF = seated(BOTTOM);
const start = pose(topF, 'side', 'Top: seated against an upright back pad, dumbbell held overhead in both hands, arms straight, elbows forward.');
const end = pose(botF, 'side', 'Bottom: upper arms still vertical beside the head, elbows bent about 110°, dumbbell behind the head.');

// Arching: hips slid forward, lower back arched away from the pad, ribs flared; shoulder blades stay on the pad.
const archWrong = pose(seated(hold(126, -19, [0.25, 1, 0.3]), { flex: [7.8, -28.3, 13.8], head: 12, pelvis: [0, 54, 1.3] }), 'side', 'Bottom: hips slid forward, lower back arched away from the back pad, ribs flared; the upper back stays on the pad.');
const archRight = pose(botF, 'side', 'Bottom: back against the pad, ribs down, upper arms vertical.');

const flareWrong = pose(seated(FLARED), 'front', 'Bottom: elbows flared wide apart, much wider than the shoulders.');
const flareRight = pose(botF, 'front', 'Bottom: elbows pointing forward, about shoulder-width apart.');

// Variations.
const varStanding = pose(standing(hold(127 + 38.8, -15, [0.25, 1, 0.35])), 'side', 'Standing, feet hip-width, same arm position: dumbbell lowered behind the head.', false);
// One arm: right elbow pointing straight up, dumbbell behind the head; left hand resting on the left hip.
const oneF = seated((f) => {
  f.arm('R', { elev: 172, plane: 70, elbow: 112, rot: 10 });
  f.armTo('L', [19, 64, -4], { pole: [1, 0.1, -0.6], hand: [-0.4, -0.6, 0.5] });
});
const varOne: Pose = oneF.pose('three-quarter', {
  note: 'One arm: right elbow pointing straight up, dumbbell lowered behind the head, left hand resting on the hip.',
  props: [...BENCH, { type: 'dumbbell', at: { mid: ['wristR', 'handR'] }, axis: [0, 0, 1] }],
});

export default (): Record<string, Pose> => ({
  start,
  end,
  'arching-back-wrong': archWrong,
  'arching-back-right': archRight,
  'elbows-flaring-wrong': flareWrong,
  'elbows-flaring-right': flareRight,
  'var-standing': varStanding,
  'var-one-arm': varOne,
  // The exercise shows cable-triceps-pushdown/end for this variation; the pose plan still lists it, so it is kept here.
});
