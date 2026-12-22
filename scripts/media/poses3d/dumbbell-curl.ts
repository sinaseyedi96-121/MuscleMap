import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, norm3, reject3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Standing dumbbell curl, both arms together, palms facing forward (supinated). Feet hip-width, soft knees, torso tall,
 * shoulder blades set back. Bottom: arms straight, dumbbells hanging just outside and a little in front of the thighs.
 * Top: elbows still by the sides (upper arms ~8° forward), elbows bent ~140°, dumbbells in front of the shoulders.
 * Handles stay level and perpendicular to the forearm: side to side for palms forward, front to back for palms in.
 */
const ANKLE_R: V3 = [-11, 7, 0];
const ANKLE_L: V3 = [11, 7, 0];
const sides = ['R', 'L'] as const;
const sg = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);

type Arms = (f: Figure) => void;

export function lifter(arms: Arms, o: { pitch?: number; flex?: [number, number, number]; pelvis?: V3; head?: number } = {}): Figure {
  const f = figure({ pelvis: o.pelvis ?? [0, 92.8, 0], pitch: o.pitch ?? 1 })
    .spine({ flex: o.flex ?? [0, 1, 1] })
    .head({ flex: o.head ?? -4 })
    .shoulder('both', { protract: -6 })
    .legTo('R', ANKLE_R, { foot: 'flat' })
    .legTo('L', ANKLE_L, { foot: 'flat' });
  arms(f);
  f.palm('both', 'supinated');
  return f;
}

/** Arms hanging, wrists `out` cm from the middle and `fwd` cm in front of the hips. */
export const hang = (out = 26, fwd = 4): Arms => (f) => {
  for (const s of sides) f.armTo(s, [sg(s) * out, 85, fwd], { pole: [sg(s) * 0.2, 0.2, -1] });
};
/** Upper arm `elev` forward, elbow bent `elbow`. */
export const curl = (elev: number, elbow: number, plane = 82): Arms => (f) => {
  f.arm('both', { elev, plane, elbow });
};

/** Handle perpendicular to the forearm, as level as possible, along `pref` (x = palms forward, z = palms in). */
function handle(f: Figure, s: 'R' | 'L', pref: V3): V3 {
  const fore = norm3(sub3(f.j(`hand${s}`), f.j(`elbow${s}`)));
  return norm3(reject3(pref, fore));
}
export const dumbbells = (f: Figure, pref: V3 = [1, 0, 0]): Prop[] =>
  sides.map((s) => ({ type: 'dumbbell', at: { mid: [`wrist${s}`, `hand${s}`] }, axis: handle(f, s, pref) }) as Prop);

export const pose = (f: Figure, view: Pose['view'], note: string, x: { marks?: Mark[]; props?: Prop[]; pref?: V3 } = {}): Pose =>
  f.pose(view, { note, props: [...(x.props ?? []), ...dumbbells(f, x.pref)], marks: x.marks });

const startF = lifter(hang());
const endF = lifter(curl(8, 140));
const start = pose(startF, 'side', 'Bottom: standing tall, arms straight at the sides, palms facing forward.');
const end = pose(endF, 'side', 'Top: elbows still by the sides, dumbbells curled up in front of the shoulders, palms facing the shoulders.');

// Swinging: hips pushed forward, torso ~18° behind vertical, lower back arched.
const PLUMB: Mark[] = [{ type: 'line', from: { joint: 'pelvis', dy: -10 }, to: { joint: 'pelvis', dy: 75 }, dashed: true }];
const swingWrong = pose(lifter(curl(18, 128), { pelvis: [0, 91.5, 4], pitch: -9, flex: [-8, -4, 0], head: 5 }), 'side', 'Top reached by pushing the hips forward and leaning back with the lower back arched.', { marks: PLUMB });
const swingRight = pose(endF, 'side', 'Top: torso upright and still, hips under the shoulders.', { marks: PLUMB });

// Elbows drifting forward: upper arms ~45° forward at the top.
const fwdWrong = pose(lifter(curl(45, 125, 85)), 'side', 'Top: elbows drifted well in front of the torso, upper arms about 45° forward.');
const fwdRight = pose(endF, 'side', 'Top: elbows by the sides, forearms close to vertical.');

// Variations.
// Supinating: starts with the palms facing the thighs; the loop runs to the main top figure, so the palms turn up.
const supF = lifter(hang(24, 2));
supF.palm('both', 'in');
const varSupinatingStart = pose(supF, 'front', 'Bottom: palms facing the thighs; they turn up as the curl starts.', { pref: [0, 0, 1] });
const BENCH: Prop[] = [
  { type: 'pad', from: [0, 40, -42], to: [0, 40, 16], thickness: 8, width: 28 },
  { type: 'frame', from: [0, 36, -30], to: [0, 0, -30], width: 3 },
  { type: 'frame', from: [0, 36, 4], to: [0, 0, 4], width: 3 },
];
const seated = (elev: number, elbow: number, plane: number): Figure =>
  figure({ pelvis: [0, 53, -6], pitch: 1 })
    .spine({ flex: [0, 1, 1] })
    .head({ flex: -4 })
    .shoulder('both', { protract: -6 })
    .arm('both', { elev, plane, elbow })
    .legTo('R', [-15, 7, 38], { foot: 'flat', toeOut: 12 })
    .legTo('L', [15, 7, 38], { foot: 'flat', toeOut: 12 })
    .palm('both', 'supinated');
const varSeatedStart = pose(seated(10, 4, 20), 'side', 'Bottom, seated upright on the end of a flat bench, feet flat: arms straight beside the bench, palms forward.', { props: BENCH });
const varSeatedEnd = pose(seated(8, 140, 82), 'side', 'Top, seated upright on the end of a flat bench, feet flat: elbows by the sides, dumbbells curled.', { props: BENCH });

export default (): Record<string, Pose> => ({
  start,
  end,
  'swinging-wrong': swingWrong,
  'swinging-right': swingRight,
  'elbows-forward-wrong': fwdWrong,
  'elbows-forward-right': fwdRight,
  'var-supinating-start': varSupinatingStart,
  'var-seated-start': varSeatedStart,
  'var-seated-end': varSeatedEnd,
});
