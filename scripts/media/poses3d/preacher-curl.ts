import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { cross3, figure, madd3, norm3, reject3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Preacher curl with a barbell, underhand grip about shoulder width. Seated (seat top y = 56), torso leaning a little
 * forward, armpits over the top of a pad that slopes about 45° down and forward. The upper arms lie on the pad and
 * stay there; only the forearms move. Bottom: arms almost straight (elbows ~15°). Top: forearms close to vertical.
 */
const DEG = Math.PI / 180;
const sides = ['R', 'L'] as const;
const UPPER_ELEV = 63; // upper arm ~45° below horizontal in the world (the upper trunk leans ~18° forward)

function lifter(elbow: number, wristBack = 0): Figure {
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
const pose = (f: Figure, view: Pose['view'], note: string, marks?: Mark[]): Pose => f.pose(view, { note, props: [...BENCH, BAR], marks });

const startF = lifter(15);
const endF = lifter(124);
const start = pose(startF, 'side', 'Bottom: seated, upper arms flat on the pad, arms almost straight, underhand grip.');
const end = pose(endF, 'side', 'Top: bar curled up, forearms close to vertical, upper arms still on the pad.');

const lockWrong = pose(lifter(-9), 'side', 'Bottom: arm dropped into a locked elbow, bent slightly backward on the pad.');
const lockRight = pose(startF, 'side', 'Bottom: arm almost straight, lowered under control.');

const FORE_LINE: Mark[] = [{ type: 'line', from: { along: ['elbowR', 'wristR'], t: 0.6 }, to: { along: ['elbowR', 'wristR'], t: 1.55 }, dashed: true }];
const wristWrong = pose(lifter(55, 60), 'side', 'Halfway: wrists bent back so the bar sits behind the line of the forearms.', FORE_LINE);
const wristRight = pose(lifter(55), 'side', 'Halfway: wrists straight, knuckles in line with the forearms.', FORE_LINE);

// Dumbbells with the thumbs up, top: handles perpendicular to the forearm in its plane of motion.
const dbs = (f: Figure): Prop[] =>
  sides.map((s) => {
    const fore = norm3(sub3(f.j(`hand${s}`), f.j(`elbow${s}`)));
    return { type: 'dumbbell', at: { mid: [`wrist${s}`, `hand${s}`] }, axis: norm3(cross3([1, 0, 0], fore)) } as Prop;
  });
const varNeutral: Pose = endF.pose('three-quarter', {
  note: 'Top with dumbbells, thumbs up (palms facing each other), upper arms on the pad.',
  props: [...BENCH, ...dbs(endF)],
});

export default (): Record<string, Pose> => ({
  start,
  end,
  'dropping-to-lockout-wrong': lockWrong,
  'dropping-to-lockout-right': lockRight,
  'wrists-bent-back-wrong': wristWrong,
  'wrists-bent-back-right': wristRight,
  'var-neutral': varNeutral,
});
