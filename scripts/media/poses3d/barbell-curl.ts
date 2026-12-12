import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, norm3, reject3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Standing barbell curl. Feet hip-width, soft knees, torso tall, shoulder blades set back. Underhand grip about
 * shoulder width (wrists 20 cm from the middle). Bottom: arms straight, bar against the front of the thighs.
 * Top: elbows still by the sides (upper arms ~10° forward), elbows bent ~145°, bar in front of the upper chest.
 */
const DEG = Math.PI / 180;
const ANKLE_R: V3 = [-11, 7, 0];
const ANKLE_L: V3 = [11, 7, 0];
const GRIP = 20;

type Arms = (f: Figure) => void;

function lifter(arms: Arms, o: { pitch?: number; flex?: [number, number, number]; pelvis?: V3; head?: number } = {}): Figure {
  const f = figure({ pelvis: o.pelvis ?? [0, 92.8, 0], pitch: o.pitch ?? 1 })
    .spine({ flex: o.flex ?? [0, 1, 1] })
    .head({ flex: o.head ?? -4 })
    .shoulder('both', { protract: -6 })
    .legTo('R', ANKLE_R, { foot: 'flat' })
    .legTo('L', ANKLE_L, { foot: 'flat' });
  arms(f);
  return f;
}

/** Forearm-relative hand: `back` degrees of wrist extension (hand tipped toward the back of the forearm). */
function wristBack(f: Figure, s: 'R' | 'L', back: number): V3 {
  const fore = norm3(sub3(f.j(`wrist${s}`), f.j(`elbow${s}`)));
  // Palm side = the side the elbow bends toward (front of the forearm). Approximated by the upward part off the forearm
  // when the forearm points forward, or the backward part when it hangs.
  const palm = norm3(reject3(sub3(f.j(`shoulder${s}`), f.j(`elbow${s}`)), fore));
  return norm3([
    fore[0] * Math.cos(back * DEG) - palm[0] * Math.sin(back * DEG),
    fore[1] * Math.cos(back * DEG) - palm[1] * Math.sin(back * DEG),
    fore[2] * Math.cos(back * DEG) - palm[2] * Math.sin(back * DEG),
  ]);
}

/** Bottom: wrists on the bar in front of the thighs, elbows pointing back. */
const hang = (grip = GRIP, z = 12): Arms => (f) => {
  for (const s of ['R', 'L'] as const) {
    const sg = s === 'R' ? -1 : 1;
    f.armTo(s, [sg * grip, 86, z], { pole: [0, 0.2, -1] });
  }
  f.palm('both', 'supinated');
};
/** Upper arm `elev` forward, elbow bent `elbow`; wrist bent back `back` degrees. */
const curl = (elev: number, elbow: number, back = 0, grip = GRIP): Arms => (f) => {
  f.arm('both', { elev, plane: 90, elbow });
  for (const s of ['R', 'L'] as const) {
    const sg = s === 'R' ? -1 : 1;
    const w = f.j(`wrist${s}`);
    const sh = f.j(`shoulder${s}`);
    // Same grip width as the bottom: move the wrist sideways, elbow kept below the shoulder.
    f.armTo(s, [sg * grip, w[1], w[2]], { pole: [sg * 0.15, -1, -0.15 + (elev > 30 ? 0.4 : 0)] });
    void sh;
  }
  f.palm('both', 'supinated');
  if (back) for (const s of ['R', 'L'] as const) f.armTo(s, f.j(`wrist${s}`), { pole: [s === 'R' ? -0.15 : 0.15, -1, -0.15], hand: wristBack(f, s, back) });
};

const BAR: Prop = { type: 'barbell', at: { mid: ['wristR', 'handR', 'wristL', 'handL'] }, plates: 'small', length: 150 };
const pose = (f: Figure, view: Pose['view'], note: string, marks?: Mark[], bar: Prop = BAR): Pose => f.pose(view, { note, props: [bar], marks });

const startF = lifter(hang());
const endF = lifter(curl(10, 145));
const start = pose(startF, 'side', 'Bottom: standing tall, arms straight, underhand grip about shoulder width, bar against the thighs.');
const end = pose(endF, 'side', 'Top: elbows still by the sides, bar curled up in front of the upper chest, torso upright.');

// Leaning back: hips pushed forward, torso ~18° behind vertical, lower back arched, elbows drifting forward.
const leanF = lifter(curl(20, 130), { pelvis: [0, 91.5, 4], pitch: -9, flex: [-8, -4, 0], head: 5 });
const leanWrong = pose(leanF, 'side', 'Top reached by throwing the hips forward and leaning the torso back with the lower back arched.', [
  { type: 'line', from: { joint: 'pelvis', dy: -10 }, to: { joint: 'pelvis', dy: 75 }, dashed: true },
]);
const leanRight = pose(endF, 'side', 'Top: standing tall, hips under the shoulders, elbows by the sides.', [
  { type: 'line', from: { joint: 'pelvis', dy: -10 }, to: { joint: 'pelvis', dy: 75 }, dashed: true },
]);

const FORE_LINE: Mark[] = [{ type: 'line', from: { along: ['elbowR', 'wristR'], t: 0.6 }, to: { along: ['elbowR', 'wristR'], t: 1.55 }, dashed: true }];
// Wrists, halfway up (forearms level), where the bend is easiest to see. The pair uses the normal loaded bar and a
// camera from the right and behind, which keeps the near plate off the hand (in the exact side view it
// covers it) while the bend stays nearly in profile.
const WRIST_CAM = { yaw: 130, pitch: 10 };
const wristsWrongF = lifter(curl(8, 92, 72));
const wristsRightF = lifter(curl(8, 92));
const wristsWrong = wristsWrongF.pose('side', { note: 'Halfway up: wrists bent back so the bar sits behind the line of the forearms.', props: [BAR], marks: FORE_LINE, camera: WRIST_CAM });
const wristsRight = wristsRightF.pose('side', { note: 'Halfway up: wrists straight, knuckles in line with the forearms.', props: [BAR], marks: FORE_LINE, camera: WRIST_CAM });

// Grip variations (front view, bottom).
const varClose = pose(lifter(hang(9, 13)), 'front', 'Close grip, bottom: hands about 18 cm apart, well inside the shoulders.');
const varWide = pose(lifter(hang(29, 11)), 'front', 'Wide grip, bottom: hands outside the shoulders, about 1.5 times shoulder width.');
const varPalmsDown = pose(lifter(curl(8, 135)), 'side', 'Reverse curl, top: overhand grip, knuckles facing forward and up, wrists straight.', [
  { type: 'label', at: { mid: ['handR', 'handL'], dy: 12 }, text: 'palms down', anchor: 'middle' },
]);

export default (): Record<string, Pose> => ({
  start,
  end,
  'leaning-back-wrong': leanWrong,
  'leaning-back-right': leanRight,
  'wrists-bent-back-wrong': wristsWrong,
  'wrists-bent-back-right': wristsRight,
  'var-palms-down': varPalmsDown,
  'var-close-grip': varClose,
  'var-wide-grip': varWide,
});
