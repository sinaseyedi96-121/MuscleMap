import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { cross3, figure, madd3, norm3, sub3, type Figure, type V3 } from '../fk3d';
import { sgnOf } from './dumbbell-bench-press';
import { chestDir, chestPt } from './dumbbell-fly';

/*
 * Decline barbell bench press. Bench tilted 15° with the head at the low end (head toward −z), knees bent over the high
 * end and the feet hooked under a roller. Grip about 1.5× shoulder width. Top: arms vertical over the shoulders.
 * Bottom: bar on the lower chest, forearms about vertical, upper arms about 50° from the torso.
 */
const ANGLE = 15;
const GRIP = 43;
const DEG = Math.PI / 180;
const PELVIS: V3 = [0, 72, 0];
const KNEE = 82;
type ArmFn = (f: Figure) => void;

function lifter(arms: ArmFn): Figure {
  const f = figure({ pelvis: PELVIS, pitch: -(90 + ANGLE) })
    .spine({ flex: [8, -13, 0] })
    .head({ flex: 8 })
    .shoulder('both', { protract: -8 })
    .leg('both', { flex: 4, abd: 6, knee: KNEE, ankle: -4, toeOut: 4 });
  arms(f);
  return f;
}
function bench(f: Figure): Prop[] {
  const p = f.frame('pelvis');
  const on = (t: number, off: number): V3 => madd3(madd3(p.o, p.z, -off), p.y, t);
  const head = on(74, 21);
  const foot = on(-30, 21);
  const shin = (['x', 'y', 'z'] as const).map((_, i) => (f.j('ankleR')[i] + f.j('ankleL')[i]) / 2) as unknown as V3;
  const knee = (['x', 'y', 'z'] as const).map((_, i) => (f.j('kneeR')[i] + f.j('kneeL')[i]) / 2) as unknown as V3;
  // Roller in front of the ankles, on a post that runs down between the legs.
  const roller: V3 = [0, shin[1] + 7, shin[2] + 10];
  return [
    { type: 'pad', from: on(84, 17), to: on(-34, 17), thickness: 8, width: 28 },
    { type: 'frame', from: head, to: [0, 0, head[2]], width: 4 },
    { type: 'frame', from: foot, to: [0, 2, foot[2]], width: 4 },
    { type: 'frame', from: [0, 2, head[2] - 8], to: [0, 2, knee[2] + 14], width: 4 },
    { type: 'frame', from: [0, 2, roller[2]], to: roller, width: 4 },
    { type: 'roller', at: roller, r: 5, length: 46 },
  ];
}

const arms = (at: (f: Figure, sgn: number) => V3, pole: V3, hand: V3 = [0, 1, 0]): ArmFn => (f) => {
  for (const s of ['R', 'L'] as const) {
    const sgn = sgnOf(s);
    f.armTo(s, at(f, sgn), { pole: [sgn * pole[0], pole[1], pole[2]], hand });
  }
};
const topAt = (grip = GRIP, pole: V3 = [1, 0, 0.3]) =>
  arms((f, sgn) => {
    const sh = f.j(sgn < 0 ? 'shoulderR' : 'shoulderL');
    const dx = Math.abs(sgn * grip - sh[0]);
    return [sgn * grip, sh[1] + Math.sqrt(58.4 ** 2 - dx * dx - 4), sh[2] + 2];
  }, pole);
const bottom = (x = GRIP, y = -26, pole: V3 = [0.75, -1, 0.9], hand: V3 = [0, 1, 0]) => arms((f, sgn) => chestPt(f, [sgn * x, y, 13]), pole, hand);

const BAR: Prop = { type: 'barbell', at: { mid: ['wristR', 'handR', 'wristL', 'handL'] }, plates: 'medium' };
const make = (f: Figure, view: Pose['view'], note: string, x: { marks?: Mark[]; camera?: { yaw: number; pitch: number } } = {}): Pose => {
  for (const s of ['R', 'L'] as const) f.palm(s, norm3(cross3([1, 0, 0], norm3(sub3(f.j(`hand${s}`), f.j(`wrist${s}`))))));
  return f.pose(view, { note, props: [...bench(f), BAR], marks: x.marks, camera: x.camera });
};

const startF = lifter(topAt());
const endF = lifter(bottom());

// Elbow flare, seen from above.
const TOP_CAM = { yaw: 0, pitch: 90 };
function flareMarks(f: Figure): Mark[] {
  const sh = f.j('shoulderL');
  const el = f.j('elbowL');
  const down = chestDir(f, [0, -1, 0]);
  const deg = Math.atan2(Math.abs(el[0] - sh[0]), el[2] - sh[2]) / DEG;
  const b = madd3([0, 0, 0], down, 30);
  return [{ type: 'angle', at: 'shoulderL', a: 'elbowL', b: { joint: 'shoulderL', dx: b[0], dy: b[1], dz: b[2] }, label: `${Math.round(deg / 5) * 5}°` }];
}
const flaredF = lifter(bottom(47, -7, [1, -0.25, 0]));

// Wrists: camera from the right and toward the head so the near plate is clear of the wrist (as in the flat bench press).
const WRIST_CAM = { yaw: 145, pitch: 8 };
const FOREARM_LINE: Mark[] = [{ type: 'line', from: { along: ['elbowR', 'wristR'], t: 0.55 }, to: { along: ['elbowR', 'wristR'], t: 1.75 }, dashed: true }];
const bentF = lifter(bottom(GRIP, -26, [0.75, -1, 0.9], [0, Math.cos(75 * DEG), -Math.sin(75 * DEG)]));

const GRIP_CAM = { yaw: 0, pitch: 58 };

export default (): Record<string, Pose> => ({
  start: make(startF, 'side', 'Top: bench tilted about 15° head-down, feet hooked, arms straight, bar over the shoulders.'),
  end: make(endF, 'side', 'Bottom: bar on the lower chest, forearms about vertical, elbows about 50° from the torso.'),
  'elbows-flared-wrong': make(flaredF, 'top', 'Seen from above, bottom: upper arms straight out to the sides, bar high on the chest near the neck.', { marks: flareMarks(flaredF), camera: TOP_CAM }),
  'elbows-flared-right': make(endF, 'top', 'Seen from above, bottom: upper arms about 45-50° from the torso, bar on the lower chest.', { marks: flareMarks(endF), camera: TOP_CAM }),
  'wrists-bent-back-wrong': make(bentF, 'side', 'Bar at the chest, wrists bent far back: the bar sits behind the forearm line.', { marks: FOREARM_LINE, camera: WRIST_CAM }),
  'wrists-bent-back-right': make(endF, 'side', 'Bar at the chest, wrists straight, bar stacked over the forearms.', { marks: FOREARM_LINE, camera: WRIST_CAM }),
  'var-medium-grip-start': make(startF, 'top', 'Medium grip, top: hands about one and a half times shoulder width.', { camera: GRIP_CAM }),
  'var-medium-grip-end': make(endF, 'top', 'Medium grip, bottom: bar on the lower chest, elbows about 50° from the torso.', { camera: GRIP_CAM }),
  'var-close-grip-start': make(lifter(topAt(25, [0.35, -0.3, 0.9])), 'top', 'Close grip, top: hands about shoulder width, arms straight.', { camera: GRIP_CAM }),
  'var-close-grip-end': make(lifter(bottom(25, -27, [0.35, -1, 0.9])), 'top', 'Close grip, bottom: hands about shoulder width, elbows close to the sides.', { camera: GRIP_CAM }),
});
