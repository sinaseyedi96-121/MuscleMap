import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, norm3, reject3, sub3, type Figure, type PalmDir, type V3 } from '../fk3d';

/*
 * Standing hammer curl, both arms together, palms facing in (thumbs up) all the way. Feet hip-width, soft knees, torso tall,
 * shoulder blades set back. Bottom: arms straight, dumbbells hanging just outside and a little in front of the thighs.
 * Top: elbows still by the sides (upper arms ~8° forward), elbows bent ~140°, dumbbells in front of the shoulders.
 * Handles stay level and perpendicular to the forearm: side to side for palms forward, front to back for palms in.
 */
const ANKLE_R: V3 = [-11, 7, 0];
const ANKLE_L: V3 = [11, 7, 0];
const sides = ['R', 'L'] as const;
const sg = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);

type Arms = (f: Figure) => void;

function lifter(arms: Arms, o: { pitch?: number; flex?: [number, number, number]; pelvis?: V3; head?: number; palm?: PalmDir } = {}): Figure {
  const f = figure({ pelvis: o.pelvis ?? [0, 92.8, 0], pitch: o.pitch ?? 1 })
    .spine({ flex: o.flex ?? [0, 1, 1] })
    .head({ flex: o.head ?? -4 })
    .shoulder('both', { protract: -6 })
    .legTo('R', ANKLE_R, { foot: 'flat' })
    .legTo('L', ANKLE_L, { foot: 'flat' });
  arms(f);
  f.palm('both', o.palm ?? 'neutral');
  return f;
}

/** Arms hanging, wrists `out` cm from the middle and `fwd` cm in front of the hips. */
const hang = (out = 26, fwd = 4): Arms => (f) => {
  for (const s of sides) f.armTo(s, [sg(s) * out, 85, fwd], { pole: [sg(s) * 0.2, 0.2, -1] });
};
/** Upper arm `elev` forward, elbow bent `elbow`. */
const curl = (elev: number, elbow: number, plane = 82): Arms => (f) => {
  f.arm('both', { elev, plane, elbow });
};

/** Handle perpendicular to the forearm, as level as possible, along `pref` (x = palms forward, z = palms in). */
function handle(f: Figure, s: 'R' | 'L', pref: V3): V3 {
  const fore = norm3(sub3(f.j(`hand${s}`), f.j(`elbow${s}`)));
  return norm3(reject3(pref, fore));
}
const dumbbells = (f: Figure, pref: V3 = [0, 0, 1]): Prop[] =>
  sides.map((s) => ({ type: 'dumbbell', at: { mid: [`wrist${s}`, `hand${s}`] }, axis: handle(f, s, pref) }) as Prop);

const pose = (f: Figure, view: Pose['view'], note: string, x: { marks?: Mark[]; props?: Prop[]; pref?: V3 } = {}): Pose =>
  f.pose(view, { note, props: [...(x.props ?? []), ...dumbbells(f, x.pref)], marks: x.marks });

const startF = lifter(hang(24, 2));
const endF = lifter(curl(8, 140));
const start = pose(startF, 'side', 'Bottom: standing tall, arms straight at the sides, palms facing the thighs.');
const end = pose(endF, 'side', 'Top: elbows still by the sides, dumbbells curled up in front of the shoulders, thumbs up.');

// Swinging: hips pushed forward, torso ~18° behind vertical, lower back arched.
const PLUMB: Mark[] = [{ type: 'line', from: { joint: 'pelvis', dy: -10 }, to: { joint: 'pelvis', dy: 75 }, dashed: true }];
const swingWrong = pose(lifter(curl(18, 128), { pelvis: [0, 91.5, 4], pitch: -9, flex: [-8, -4, 0], head: 5 }), 'side', 'Top reached by pushing the hips forward and leaning back with the lower back arched.', { marks: PLUMB });
const swingRight = pose(endF, 'side', 'Top: torso upright and still, hips under the shoulders.', { marks: PLUMB });

// Elbows drifting forward: upper arms ~45° forward at the top.
const fwdWrong = pose(lifter(curl(45, 125, 85)), 'side', 'Top: elbows drifted well in front of the torso, upper arms about 45° forward.');
const fwdRight = pose(endF, 'side', 'Top: elbows by the sides, forearms close to vertical.');

// Palms down (reverse curl) with dumbbells: handles side to side, knuckles forward. Three-quarter view for the grip.
const varDownStart = pose(lifter(hang(24, 4), { palm: 'pronated' }), 'three-quarter', 'Reverse curl, bottom: palms facing back, knuckles forward, arms straight.', { pref: [1, 0, 0] });
const varDownEnd = pose(lifter(curl(8, 135), { palm: 'pronated' }), 'three-quarter', 'Reverse curl, top: palms down and forward, wrists straight, elbows by the sides.', { pref: [1, 0, 0] });

// Variation: across the body. Right upper arm still by the side, forearm turned in so the dumbbell ends in front of the
// left shoulder; left arm hanging. The loop starts from the main bottom figure.
const crossF = lifter((f) => {
  f.arm('R', { elev: 10, plane: 80, elbow: 128, rot: 58 });
  f.armTo('L', [24, 85, 2], { pole: [0.2, 0.2, -1] });
});
const varCross = pose(crossF, 'front', 'Top, one arm: right dumbbell curled up and across toward the left shoulder, thumb up, upper arm still by the side.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'swinging-wrong': swingWrong,
  'swinging-right': swingRight,
  'elbows-forward-wrong': fwdWrong,
  'elbows-forward-right': fwdRight,
  'var-palms-down-start': varDownStart,
  'var-palms-down-end': varDownEnd,
  'var-cross-body-end': varCross,
});
