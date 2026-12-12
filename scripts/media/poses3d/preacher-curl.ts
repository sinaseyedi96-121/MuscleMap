import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { cross3, figure, madd3, norm3, reject3, sub3, type Figure, type PalmDir, type V3 } from '../fk3d';

/*
 * Preacher curl with a barbell, underhand grip about shoulder width. Seated (seat top y = 56), torso leaning a little
 * forward, armpits over the top of a pad that slopes about 45° down and forward. The upper arms lie on the pad and
 * stay there; only the forearms move. Bottom: arms almost straight (elbows ~15°). Top: forearms close to vertical.
 */
const DEG = Math.PI / 180;
const sides = ['R', 'L'] as const;
const UPPER_ELEV = 63; // upper arm ~45° below horizontal in the world (the upper trunk leans ~18° forward)

function lifter(elbow: number, wristBack = 0, palm: PalmDir = 'supinated'): Figure {
  const f = figure({ pelvis: [0, 64, -4], pitch: 8 })
    .spine({ flex: [3, 6, 4] })
    .head({ flex: 4 })
    .shoulder('both', { protract: 4 })
    .arm('both', { elev: UPPER_ELEV, plane: 86, elbow });
  for (const s of sides) {
    const sg = s === 'R' ? -1 : 1;
    f.legTo(s, [sg * 15, 7, 32], { foot: 'flat', toeOut: 10 });
  }
  if (wristBack) {
    for (const s of sides) {
      const fore = norm3(sub3(f.j(`wrist${s}`), f.j(`elbow${s}`)));
      const palm = norm3(reject3(sub3(f.j(`shoulder${s}`), f.j(`elbow${s}`)), fore));
      const a = wristBack * DEG;
      const hand: V3 = [fore[0] * Math.cos(a) - palm[0] * Math.sin(a), fore[1] * Math.cos(a) - palm[1] * Math.sin(a), fore[2] * Math.cos(a) - palm[2] * Math.sin(a)];
      f.armTo(s, f.j(`wrist${s}`), { pole: sub3(f.j(`elbow${s}`), f.j(`shoulder${s}`)), hand });
    }
  }
  f.palm('both', palm);
  return f;
}

// Preacher bench, fixed (computed once from the lifter's upper arms, which never move).
const ref = lifter(15);
const shMid: V3 = [0, (ref.j('shoulderR')[1] + ref.j('shoulderL')[1]) / 2, ref.j('shoulderR')[2]];
const armDir = norm3(sub3(ref.j('elbowR'), ref.j('shoulderR')));
const armDirMid = norm3([0, armDir[1], armDir[2]]);
const under = norm3([0, -armDirMid[2], armDirMid[1]]); // perpendicular, toward down-back
const padFrom = madd3(madd3(shMid, armDirMid, 3), under, 13);
const padTo = madd3(padFrom, armDirMid, 34);
const padMid = madd3(padFrom, armDirMid, 22);
const BENCH: Prop[] = [
  { type: 'pad', from: padFrom, to: padTo, thickness: 16, width: 62 },
  { type: 'frame', from: madd3(padMid, under, 8), to: [0, 0, padMid[2] - 4], width: 4 },
  { type: 'pad', from: [0, 52, -22], to: [0, 52, 12], thickness: 8, width: 32 },
  { type: 'frame', from: [0, 48, -6], to: [0, 0, -6], width: 4 },
  { type: 'frame', from: [0, 0, -30], to: [0, 0, padMid[2] + 10], width: 4 },
];
const BAR: Prop = { type: 'barbell', at: { mid: ['wristR', 'handR', 'wristL', 'handL'] }, plates: 'small', length: 150 };
// Side figures from the right and a little behind, so the near plate does not hide the hands.
const SIDE_CAM = { yaw: 125, pitch: 18 };
const pose = (f: Figure, view: Pose['view'], note: string, marks?: Mark[]): Pose =>
  f.pose(view, { note, props: [...BENCH, BAR], marks, ...(view === 'side' ? { camera: SIDE_CAM } : {}) });

const startF = lifter(15);
const endF = lifter(124);
const start = pose(startF, 'side', 'Bottom: seated, upper arms flat on the pad, arms almost straight, underhand grip.');
const end = pose(endF, 'side', 'Top: bar curled up, forearms close to vertical, upper arms still on the pad.');

// Locked vs soft: the wrong arm is fully straight and bent a little backward over the pad; the right arm stops
// clearly short of straight (~32°, about 148° at the elbow). A short label under the elbow names each.
const elbowLabel = (text: string): Mark[] => [{ type: 'label', at: { joint: 'elbowR', dy: -24, dz: -4 }, text, anchor: 'middle' }];
const lockWrong = pose(lifter(-10), 'side', 'Bottom: arm dropped into a locked elbow, bent slightly backward over the pad.', elbowLabel('locked'));
const lockRight = pose(lifter(32), 'side', 'Bottom: arm still clearly bent (about 150° at the elbow), lowered under control.', elbowLabel('soft'));

const FORE_LINE: Mark[] = [{ type: 'line', from: { along: ['elbowR', 'wristR'], t: 0.6 }, to: { along: ['elbowR', 'wristR'], t: 1.55 }, dashed: true }];
// Wrist pair in the three-quarter camera: the plates sit well clear of the hands, the bent-back hands turn their palms
// to the camera while the straight ones are seen edge-on along the forearms; the dashed line continues the forearm.
const WRIST_CAM = { yaw: 45, pitch: 20 };
const wristPose = (f: Figure, note: string): Pose => f.pose('side', { note, props: [...BENCH, BAR], marks: FORE_LINE, camera: WRIST_CAM });
const wristWrong = wristPose(lifter(55, 72), 'Halfway: wrists bent back so the bar sits behind the line of the forearms.');
const wristRight = wristPose(lifter(55), 'Halfway: wrists straight, knuckles in line with the forearms.');

// Dumbbells with the thumbs up, top: handles perpendicular to the forearm in its plane of motion.
const dbs = (f: Figure): Prop[] =>
  sides.map((s) => {
    const fore = norm3(sub3(f.j(`hand${s}`), f.j(`elbow${s}`)));
    return { type: 'dumbbell', at: { mid: [`wrist${s}`, `hand${s}`] }, axis: norm3(cross3([1, 0, 0], fore)) } as Prop;
  });
const neutralPose = (f: Figure, note: string): Pose => f.pose('three-quarter', { note, props: [...BENCH, ...dbs(f)] });
const varNeutralStart = neutralPose(lifter(15, 0, 'neutral'), 'Bottom with dumbbells, thumbs up (palms facing each other), arms almost straight on the pad.');
const varNeutralEnd = neutralPose(lifter(124, 0, 'neutral'), 'Top with dumbbells, thumbs up (palms facing each other), upper arms on the pad.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'dropping-to-lockout-wrong': lockWrong,
  'dropping-to-lockout-right': lockRight,
  'wrists-bent-back-wrong': wristWrong,
  'wrists-bent-back-right': wristRight,
  'var-neutral-start': varNeutralStart,
  'var-neutral-end': varNeutralEnd,
});
