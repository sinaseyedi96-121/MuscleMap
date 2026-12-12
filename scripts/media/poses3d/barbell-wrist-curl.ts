import type { Mark, PointRef, Pose, Prop } from '../../../src/schema/pose';
import { dist3, figure, madd3, mul3, norm3, reject3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Seated barbell wrist curl. Sitting on the end of a flat bench (pad top y = 44) facing +z, feet flat about hip-width,
 * torso leaning forward. Forearms resting on the thighs, palms up, wrists just past the knees; only the hands move.
 * Bottom: wrists bent back ~45°. Top: wrists curled up ~50°. A light bar drawn without plates so the side view shows the hands.
 */
const DEG = Math.PI / 180;
const sides = ['R', 'L'] as const;
const sg = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);
const BENCH: Prop[] = [
  { type: 'pad', from: [0, 40, -50], to: [0, 40, 8], thickness: 8, width: 28 },
  { type: 'frame', from: [0, 36, -38], to: [0, 0, -38], width: 3 },
  { type: 'frame', from: [0, 36, -4], to: [0, 0, -4], width: 3 },
];
const WRIST_X = 13;
/** Wrist on the forearm's rest spot just past the knee. */
const WRIST: V3 = [WRIST_X, 61.5, 43];

interface Opt {
  /** Wrist angle: + curled up (flexion toward the palm), − bent back. */
  wrist: number;
  /** Palms down (reverse wrist curl). */
  palmsDown?: boolean;
  /** Raise the wrists (forearms lifted off the thighs). */
  lift?: V3;
}
function lifter(o: Opt): Figure {
  const f = figure({ pelvis: [0, 53, -8], pitch: 20 })
    .spine({ flex: [4, 6, 5] })
    .head({ flex: 8 });
  for (const s of sides) f.legTo(s, [sg(s) * 15, 7, 40], { foot: 'flat', toeOut: 8 });
  for (const s of sides) {
    const w: V3 = [sg(s) * WRIST[0] + (o.lift?.[0] ?? 0), WRIST[1] + (o.lift?.[1] ?? 0), WRIST[2] + (o.lift?.[2] ?? 0)];
    f.armTo(s, w, { pole: [sg(s) * 0.5, -0.4, -1] });
    const fore = norm3(sub3(f.j(`wrist${s}`), f.j(`elbow${s}`)));
    // Palm side of the forearm: up (palms up) or down (palms down).
    const palm = norm3(reject3([0, o.palmsDown ? -1 : 1, 0], fore));
    const a = o.wrist * DEG;
    const hand: V3 = [fore[0] * Math.cos(a) + palm[0] * Math.sin(a), fore[1] * Math.cos(a) + palm[1] * Math.sin(a), fore[2] * Math.cos(a) + palm[2] * Math.sin(a)];
    f.armTo(s, w, { pole: sub3(f.j(`elbow${s}`), f.j(`shoulder${s}`)), hand });
    // The palm turns with the hand: palm side of the forearm tipped by the wrist angle.
    f.palm(s, [palm[0] * Math.cos(a) - fore[0] * Math.sin(a), palm[1] * Math.cos(a) - fore[1] * Math.sin(a), palm[2] * Math.cos(a) - fore[2] * Math.sin(a)]);
  }
  return f;
}
const BAR = (at: PointRef = { mid: ['wristR', 'handR', 'wristL', 'handL'] }): Prop => ({ type: 'barbell', at, plates: 'none', length: 130 });
const pose = (f: Figure, note: string, x: { marks?: Mark[]; bar?: Prop; camera?: { yaw: number; pitch: number } } = {}): Pose =>
  f.pose('side', { note, props: [...BENCH, x.bar ?? BAR()], marks: x.marks, camera: x.camera });
/**
 * The animation: close to profile, so the hand's ~95° sweep at the wrist is seen side-on, and a little from above so
 * the palms show. The bar has no plates and is seen nearly end-on, so it does not hide the hands.
 */
const MAIN_CAM = { yaw: 85, pitch: 15 };

const startF = lifter({ wrist: -45 });
const endF = lifter({ wrist: 50 });
const start = pose(startF, 'Bottom: seated, forearms on the thighs, palms up, wrists bent back about 45°.', { camera: MAIN_CAM });
const end = pose(endF, 'Top: forearms still on the thighs, wrists curled up about 50°.', { camera: MAIN_CAM });

const FORE_LINE: Mark[] = [{ type: 'line', from: { along: ['elbowR', 'wristR'], t: 0.6 }, to: { along: ['elbowR', 'wristR'], t: 1.5 }, dashed: true }];
// The ring sits on the wrist and hides the small hand, so a label above it names the bend.
const bendMark = (text: string): Mark[] => [...FORE_LINE, { type: 'label', at: { joint: 'wristR', dy: 27, dz: -6 }, text, anchor: 'middle' }];
const bounceWrong = pose(lifter({ wrist: -85 }), 'Bottom: heavy bar dropped so the wrists bend back as far as they go, hands nearly vertical.', {
  marks: bendMark('fully back'),
});
const bounceRight = pose(startF, 'Bottom: wrists bent back about 45°, a comfortable stretch.', { marks: bendMark('about 45°') });

const liftWrong = pose(lifter({ wrist: 35, lift: [0, 16, -6] }), 'Top: forearms and elbows lifted off the thighs, elbows bent more, the arms lifting the bar.');
const liftRight = pose(endF, 'Top: forearms on the thighs, only the wrists curled.');

// Reverse wrist curl: palms down. Bottom: hands hanging down past the knees; top: hands lifted up and back. Seen close
// to profile like the main animation (the sweep side-on), a little more from above so the backs of the hands show.
const REV_CAM = { yaw: 85, pitch: 20 };
const revPose = (f: Figure, note: string): Pose => f.pose('side', { note, props: [...BENCH, BAR()], camera: REV_CAM });
const varPalmsDownStart = revPose(lifter({ wrist: 45, palmsDown: true }), 'Reverse wrist curl, bottom: palms down, hands lowered past the knees.');
const varPalmsDownEnd = revPose(lifter({ wrist: -40, palmsDown: true }), 'Reverse wrist curl, top: palms down, hands lifted up and back, forearms on the thighs.');
// Bar rolled to the fingertips: wrists bent back further than the main bottom (~65°), fingers opened, the bar resting
// against the palm side of the tip of the hand (the hands are drawn without fingers, so a label names it). The bar uses
// the same reference as the main figures (with an offset), so the loop to the main top figure keeps it in the hands.
const ROLL_WRIST = -65;
const rollF = lifter({ wrist: ROLL_WRIST });
const handDir = norm3(sub3(rollF.j('handR'), rollF.j('wristR')));
const rollFore = norm3(sub3(rollF.j('wristR'), rollF.j('elbowR')));
const rollUp = norm3(reject3([0, 1, 0], rollFore));
const ra = ROLL_WRIST * DEG;
const rollPalm = norm3(madd3(mul3(rollUp, Math.cos(ra)), rollFore, -Math.sin(ra)));
const off = madd3(mul3(handDir, dist3(rollF.j('handR'), rollF.j('wristR')) / 2), rollPalm, 1.5);
const varRollStart = pose(rollF, 'Bottom: fingers opened, bar rolled down to the fingertips, wrists bent back further.', {
  bar: BAR({ mid: ['wristR', 'handR', 'wristL', 'handL'], dx: off[0], dy: off[1], dz: off[2] }),
  marks: [{ type: 'label', at: { joint: 'handR', dy: -20, dz: -16 }, text: 'bar on the fingertips', anchor: 'middle' }],
  camera: MAIN_CAM,
});

export default (): Record<string, Pose> => ({
  start,
  end,
  'too-heavy-bounce-wrong': bounceWrong,
  'too-heavy-bounce-right': bounceRight,
  'forearms-lifting-wrong': liftWrong,
  'forearms-lifting-right': liftRight,
  'var-palms-down-start': varPalmsDownStart,
  'var-palms-down-end': varPalmsDownEnd,
  'var-roll-to-fingers-start': varRollStart,
});
