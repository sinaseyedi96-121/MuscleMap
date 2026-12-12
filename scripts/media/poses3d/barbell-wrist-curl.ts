import type { Mark, PointRef, Pose, Prop } from '../../../src/schema/pose';
import { figure, madd3, norm3, reject3, sub3, type Figure, type V3 } from '../fk3d';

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
  }
  return f;
}
const BAR = (at: PointRef = { mid: ['wristR', 'handR', 'wristL', 'handL'] }): Prop => ({ type: 'barbell', at, plates: 'none', length: 130 });
const pose = (f: Figure, note: string, x: { marks?: Mark[]; bar?: Prop } = {}): Pose => f.pose('side', { note, props: [...BENCH, x.bar ?? BAR()], marks: x.marks });

const startF = lifter({ wrist: -45 });
const endF = lifter({ wrist: 50 });
const start = pose(startF, 'Bottom: seated, forearms on the thighs, palms up, wrists bent back about 45°.');
const end = pose(endF, 'Top: forearms still on the thighs, wrists curled up about 50°.');

const FORE_LINE: Mark[] = [{ type: 'line', from: { along: ['elbowR', 'wristR'], t: 0.6 }, to: { along: ['elbowR', 'wristR'], t: 1.5 }, dashed: true }];
// The ring sits on the wrist and hides the small hand, so a label above it names the bend.
const bendMark = (text: string): Mark[] => [...FORE_LINE, { type: 'label', at: { joint: 'wristR', dy: 27, dz: -6 }, text, anchor: 'middle' }];
const bounceWrong = pose(lifter({ wrist: -85 }), 'Bottom: heavy bar dropped so the wrists bend back as far as they go, hands nearly vertical.', {
  marks: bendMark('fully back'),
});
const bounceRight = pose(startF, 'Bottom: wrists bent back about 45°, a comfortable stretch.', { marks: bendMark('about 45°') });

const liftWrong = pose(lifter({ wrist: 35, lift: [0, 16, -6] }), 'Top: forearms and elbows lifted off the thighs, elbows bent more, the arms lifting the bar.');
const liftRight = pose(endF, 'Top: forearms on the thighs, only the wrists curled.');

// Reverse wrist curl: palms down, hands lifted up and back.
const varPalmsDown = pose(lifter({ wrist: -40, palmsDown: true }), 'Reverse wrist curl, top: palms down, hands lifted up and back, forearms on the thighs.', {
  marks: [{ type: 'label', at: { joint: 'handR', dy: 14 }, text: 'palms down', anchor: 'middle' }],
});
// Bar rolled to the fingertips: fingers opened, the bar about 5 cm past the knuckles along the hand.
const rollF = lifter({ wrist: -50 });
const handMid = (f: Figure): V3 => {
  const r = f.j('handR');
  const l = f.j('handL');
  return [(r[0] + l[0]) / 2, (r[1] + l[1]) / 2, (r[2] + l[2]) / 2];
};
const handDir = norm3(sub3(rollF.j('handR'), rollF.j('wristR')));
const varRoll = pose(rollF, 'Bottom: fingers opened, bar rolled down to the fingertips, wrists bent back.', { bar: BAR(madd3(handMid(rollF), handDir, 4)) });

export default (): Record<string, Pose> => ({
  start,
  end,
  'too-heavy-bounce-wrong': bounceWrong,
  'too-heavy-bounce-right': bounceRight,
  'forearms-lifting-wrong': liftWrong,
  'forearms-lifting-right': liftRight,
  'var-palms-down': varPalmsDown,
  'var-roll-to-fingers': varRoll,
});
