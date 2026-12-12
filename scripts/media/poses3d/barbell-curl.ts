import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { cross3, dot3, figure, norm3, reject3, sub3, type Figure, type V3 } from '../fk3d';
import type { PalmDir } from '../fk3d';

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
const hang = (grip = GRIP, z = 12, palm: PalmDir = 'supinated'): Arms => (f) => {
  for (const s of ['R', 'L'] as const) {
    const sg = s === 'R' ? -1 : 1;
    f.armTo(s, [sg * grip, 86, z], { pole: [0, 0.2, -1] });
  }
  f.palm('both', palm);
};
/** Upper arm `elev` forward, elbow bent `elbow`; wrist bent back `back` degrees. */
const curl = (elev: number, elbow: number, back = 0, grip = GRIP, palm: PalmDir = 'supinated'): Arms => (f) => {
  f.arm('both', { elev, plane: 90, elbow });
  for (const s of ['R', 'L'] as const) {
    const sg = s === 'R' ? -1 : 1;
    const w = f.j(`wrist${s}`);
    const sh = f.j(`shoulder${s}`);
    // Same grip width as the bottom: move the wrist sideways, elbow kept below the shoulder.
    f.armTo(s, [sg * grip, w[1], w[2]], { pole: [sg * 0.15, -1, -0.15 + (elev > 30 ? 0.4 : 0)] });
    void sh;
  }
  f.palm('both', palm);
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
// camera from the side and a little in front: the near plate sits by the hip, off the hands, and the bent-back hand
// shows its palm to the camera while the straight one is seen edge-on, in line with the forearm.
const WRIST_CAM = { yaw: 65, pitch: 10 };
const wristsWrongF = lifter(curl(8, 92, 72));
const wristsRightF = lifter(curl(8, 92));
const wristsWrong = wristsWrongF.pose('side', { note: 'Halfway up: wrists bent back so the bar sits behind the line of the forearms.', props: [BAR], marks: FORE_LINE, camera: WRIST_CAM });
const wristsRight = wristsRightF.pose('side', { note: 'Halfway up: wrists straight, knuckles in line with the forearms.', props: [BAR], marks: FORE_LINE, camera: WRIST_CAM });

// Grip variations: a full rep each. Width from the front; the reverse grip at three-quarter, where the backs of the
// hands and the straight wrists show.
const varCloseStart = pose(lifter(hang(9, 13)), 'front', 'Close grip, bottom: hands about 18 cm apart, well inside the shoulders.');
const varCloseEnd = pose(lifter(curl(10, 145, 0, 9)), 'front', 'Close grip, top: hands still about 18 cm apart, elbows by the sides.');
const varWideStart = pose(lifter(hang(29, 11)), 'front', 'Wide grip, bottom: hands outside the shoulders, about 1.5 times shoulder width.');
const varWideEnd = pose(lifter(curl(10, 145, 0, 29)), 'front', 'Wide grip, top: hands still outside the shoulders, elbows by the sides.');
const varPalmsDownStart = pose(lifter(hang(GRIP, 12, 'pronated')), 'three-quarter', 'Reverse curl, bottom: overhand grip, knuckles forward, bar against the thighs.');
const varPalmsDownEnd = pose(lifter(curl(8, 135, 0, GRIP, 'pronated')), 'three-quarter', 'Reverse curl, top: overhand grip, knuckles facing forward and up, wrists straight.');

/*
 * EZ bar: the hands hold the outer angled parts, palms turned ~27° from palms-up toward thumbs-up. The bar is drawn
 * with tubes whose bends lie in the plane across the forearms, so it turns with the hands; a mid keyframe (forearms
 * level) keeps it turning the right way.
 */
const EZ_W = 6; // cm: height of the bends
const EZ_A = Math.atan2(EZ_W, 12) / DEG;
function ezPalm(f: Figure, s: 'R' | 'L'): V3 {
  const el = f.j(`elbow${s}`);
  const fore = norm3(sub3(f.j(`wrist${s}`), el));
  let ant = reject3(sub3(f.j(`shoulder${s}`), el), fore);
  if (dot3(norm3(sub3(el, f.j(`shoulder${s}`))), fore) > Math.cos(15 * DEG)) ant = reject3([0, 0, 1], fore);
  ant = norm3(ant);
  let med = norm3(cross3(fore, ant));
  if (med[0] * (s === 'R' ? 1 : -1) < 0) med = [-med[0], -med[1], -med[2]];
  const a = EZ_A * DEG;
  return norm3([ant[0] * Math.cos(a) + med[0] * Math.sin(a), ant[1] * Math.cos(a) + med[1] * Math.sin(a), ant[2] * Math.cos(a) + med[2] * Math.sin(a)]);
}
function ezBar(f: Figure): Prop[] {
  const fore = norm3(sub3(f.j('wristR'), f.j('elbowR')));
  const v = norm3([0, -fore[2], fore[1]]);
  const G = ['wristR', 'handR', 'wristL', 'handL'] as const;
  const pt = (x: number, h: number) => ({ mid: [...G], dx: x, dy: (h - EZ_W / 2) * v[1], dz: (h - EZ_W / 2) * v[2] });
  const path: [number, number][] = [[-75, 0], [-26, 0], [-14, EZ_W], [-5, 0], [5, 0], [14, EZ_W], [26, 0], [75, 0]];
  const props: Prop[] = [];
  for (let i = 0; i + 1 < path.length; i++) props.push({ type: 'frame', from: pt(...path[i]), to: pt(...path[i + 1]), width: 2.8 });
  for (const x of [-62, 62]) props.push({ type: 'plates', at: pt(x, 0), axis: [1, 0, 0], plates: 'small' });
  return props;
}
function ezPose(arms: Arms, note: string): Pose {
  const f = lifter(arms);
  f.palm('R', ezPalm(f, 'R')).palm('L', ezPalm(f, 'L'));
  return f.pose('three-quarter', { note, props: ezBar(f), camera: { yaw: 35, pitch: 30 } });
}
const varEzStart = ezPose(hang(), 'EZ bar, bottom: hands on the outer bends, palms turned partly toward each other.');
const varEzMid = ezPose(curl(4, 90), 'EZ bar, halfway: forearms level, palms angled up and in.');
const varEzEnd = ezPose(curl(10, 145), 'EZ bar, top: elbows by the sides, palms angled toward the face.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'leaning-back-wrong': leanWrong,
  'leaning-back-right': leanRight,
  'wrists-bent-back-wrong': wristsWrong,
  'wrists-bent-back-right': wristsRight,
  'var-palms-down-start': varPalmsDownStart,
  'var-palms-down-end': varPalmsDownEnd,
  'var-close-grip-start': varCloseStart,
  'var-close-grip-end': varCloseEnd,
  'var-wide-grip-start': varWideStart,
  'var-wide-grip-end': varWideEnd,
  'var-ez-bar-start': varEzStart,
  'var-ez-bar-mid': varEzMid,
  'var-ez-bar-end': varEzEnd,
});
