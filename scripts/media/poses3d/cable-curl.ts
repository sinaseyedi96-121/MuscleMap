import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, norm3, reject3, sub3, type Figure, type PalmDir, type V3 } from '../fk3d';

/*
 * Cable curl at a low pulley, standing about one step from the machine and facing it. Straight bar, underhand grip
 * about shoulder width (wrists 20 cm from the middle). Bottom: arms straight, bar in front of the thighs, cable running
 * down and forward to the pulley. Top: elbows still by the sides, bar in front of the upper chest.
 */
const ANKLE_R: V3 = [-11, 7, 0];
const ANKLE_L: V3 = [11, 7, 0];
const GRIP = 20;
const sides = ['R', 'L'] as const;
const sg = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);

/** Cable column: pulley `pulley`, frame and weight stack behind it (`dir` = +1 when the column is in front of the lifter). */
function tower(pulley: V3, dir: 1 | -1): Prop[] {
  const back = pulley[2] + dir * 12;
  return [
    { type: 'stack', at: [pulley[0], 0, back], h: 60 },
    { type: 'frame', from: [pulley[0] - 18, 0, back], to: [pulley[0] - 18, 205, back], width: 5 },
    { type: 'frame', from: [pulley[0] + 18, 0, back], to: [pulley[0] + 18, 205, back], width: 5 },
    { type: 'frame', from: [pulley[0] - 18, 205, back], to: [pulley[0] + 18, 205, back], width: 5 },
    { type: 'frame', from: [pulley[0], pulley[1], back], to: pulley, width: 3 },
  ];
}
const PULLEY: V3 = [0, 12, 62];
const MACHINE = tower(PULLEY, 1);
const BAR: Prop[] = [
  { type: 'bar', at: { mid: ['wristR', 'handR', 'wristL', 'handL'] }, length: 52 },
  { type: 'cable', from: { mid: ['wristR', 'handR', 'wristL', 'handL'] }, to: PULLEY, handle: 'none' },
];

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
const hang = (grip = GRIP, z = 12, palm: PalmDir = 'supinated'): Arms => (f) => {
  for (const s of sides) f.armTo(s, [sg(s) * grip, 86, z], { pole: [0, 0.2, -1] });
  f.palm('both', palm);
};
/** Upper arm `elev` forward, elbow bent `elbow`, wrists `grip` cm from the middle. */
const curl = (elev: number, elbow: number, grip = GRIP, palm: PalmDir = 'supinated'): Arms => (f) => {
  f.arm('both', { elev, plane: 90, elbow });
  for (const s of sides) {
    const w = f.j(`wrist${s}`);
    f.armTo(s, [sg(s) * grip, w[1], w[2]], { pole: [sg(s) * 0.15, -1, -0.15] });
  }
  f.palm('both', palm);
};

const pose = (f: Figure, view: Pose['view'], note: string, marks?: Mark[], handle: Prop[] = BAR): Pose =>
  f.pose(view, { note, props: [...MACHINE, ...handle], marks });

const startF = lifter(hang());
const endF = lifter(curl(8, 142));
const start = pose(startF, 'side', 'Bottom: facing a low pulley about one step away, arms straight, bar in front of the thighs, palms up.');
const end = pose(endF, 'side', 'Top: elbows still by the sides, bar curled up in front of the upper chest.');

const PLUMB: Mark[] = [{ type: 'line', from: { joint: 'pelvis', dy: -10 }, to: { joint: 'pelvis', dy: 75 }, dashed: true }];
const leanWrong = pose(lifter(curl(18, 128), { pelvis: [0, 91.5, 4], pitch: -9, flex: [-8, -4, 0], head: 5 }), 'side', 'Top reached by leaning back against the cable, hips forward, lower back arched.', PLUMB);
const leanRight = pose(endF, 'side', 'Top: torso upright, hips under the shoulders.', PLUMB);

const fwdWrong = pose(lifter(curl(45, 125)), 'side', 'Top: elbows drifted well in front of the torso, upper arms about 45° forward.');
const fwdRight = pose(endF, 'side', 'Top: elbows by the sides, forearms close to vertical.');

// Rope, thumbs up: hands closer together, a cable from each rope end to the pulley.
const ROPE: Prop[] = sides.map((s) => ({ type: 'cable', from: { mid: [`wrist${s}`, `hand${s}`] }, to: PULLEY, handle: 'rope' }) as Prop);
const varRopeStart = pose(lifter(hang(9, 13, 'neutral')), 'three-quarter', 'Bottom with a rope: arms straight, thumbs forward, palms facing each other.', undefined, ROPE);
const varRopeEnd = pose(lifter(curl(8, 140, 9, 'neutral')), 'three-quarter', 'Top with a rope: thumbs up, palms facing each other, elbows by the sides.', undefined, ROPE);

// Facing away from a low pulley, staggered stance, right arm drawn ~25° behind the torso, single handle. The upper
// arm stays back while the elbow bends.
const PULLEY_BACK: V3 = [-14, 12, -58];
const away = (elbow: number): Figure =>
  figure({ pelvis: [0, 91, 2], pitch: 3 })
    .spine({ flex: [0, 1, 1] })
    .head({ flex: -4 })
    .shoulder('both', { protract: -4 })
    .arm('R', { elev: 25, plane: -88, elbow })
    .arm('L', { elev: 6, plane: 20, elbow: 10 })
    .legTo('R', [-11, 7, -12], { foot: 'flat' })
    .legTo('L', [11, 7, 17], { foot: 'flat' })
    .palm('R', 'supinated')
    .palm('L', 'in');
const handleAxis = (f: Figure): V3 => norm3(reject3([1, 0, 0], sub3(f.j('handR'), f.j('elbowR'))));
const awayPose = (f: Figure, note: string): Pose =>
  f.pose('side', {
    note,
    props: [
      ...tower(PULLEY_BACK, -1),
      { type: 'cable', from: { mid: ['wristR', 'handR'] }, to: PULLEY_BACK, handle: 'single' },
      { type: 'bar', at: { mid: ['wristR', 'handR'] }, axis: handleAxis(f), length: 13 },
    ],
  });
const varAwayStart = awayPose(away(4), 'Start, facing away from a low pulley: one foot forward, right arm straight and drawn about 25° behind the torso, single handle, palm forward.');
const varAwayEnd = awayPose(away(142), 'Top: upper arm still about 25° behind the torso, elbow fully bent, handle in front of the chest.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'leaning-back-wrong': leanWrong,
  'leaning-back-right': leanRight,
  'elbows-forward-wrong': fwdWrong,
  'elbows-forward-right': fwdRight,
  'var-rope-start': varRopeStart,
  'var-rope-end': varRopeEnd,
  'var-facing-away-start': varAwayStart,
  'var-facing-away-end': varAwayEnd,
});
