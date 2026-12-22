import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, madd3, mul3, norm3, reject3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Seated dumbbell reverse wrist curl. Sitting on the end of a flat bench (pad top y = 44) facing +z, forearms resting on
 * the thighs, palms down, wrists just past the knees; only the hands move (same body as the barbell wrist curl).
 * Bottom: hands hanging about 45° below the forearms. Top: hands lifted about 40° above the forearm line.
 */
const DEG = Math.PI / 180;
const sides = ['R', 'L'] as const;
const sg = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);
export const BENCH: Prop[] = [
  { type: 'pad', from: [0, 40, -50], to: [0, 40, 8], thickness: 8, width: 28 },
  { type: 'frame', from: [0, 36, -38], to: [0, 0, -38], width: 3 },
  { type: 'frame', from: [0, 36, -4], to: [0, 0, -4], width: 3 },
];
const DUMBBELLS: Prop[] = sides.map((s) => ({ type: 'dumbbell', at: { mid: [`wrist${s}`, `hand${s}`] }, axis: [1, 0, 0] }) as Prop);
const WRIST: V3 = [16, 61.5, 43];

/** `up`: degrees the back of the hand is lifted above the forearm line (− = hanging below it). */
export function lifter(up: number, lift: V3 = [0, 0, 0]): Figure {
  const f = figure({ pelvis: [0, 53, -8], pitch: 20 })
    .spine({ flex: [4, 6, 5] })
    .head({ flex: 8 });
  for (const s of sides) f.legTo(s, [sg(s) * 17, 7, 40], { foot: 'flat', toeOut: 8 });
  for (const s of sides) {
    const w: V3 = [sg(s) * WRIST[0], WRIST[1] + lift[1], WRIST[2] + lift[2]];
    f.armTo(s, w, { pole: [sg(s) * 0.5, -0.4, -1] });
    const fore = norm3(sub3(w, f.j(`elbow${s}`)));
    const back = norm3(reject3([0, 1, 0], fore)); // back of the hand: up
    const a = up * DEG;
    const hand = madd3(mul3(fore, Math.cos(a)), back, Math.sin(a));
    f.armTo(s, w, { pole: sub3(f.j(`elbow${s}`), f.j(`shoulder${s}`)), hand });
    f.palm(s, madd3(mul3(fore, Math.sin(a)), back, -Math.cos(a)));
  }
  return f;
}
const CAM = { yaw: 85, pitch: 18 };
const pose = (f: Figure, note: string, marks?: Mark[]): Pose => f.pose('side', { note, props: [...BENCH, ...DUMBBELLS], marks, camera: CAM });

const startF = lifter(-45);
const endF = lifter(42);
const FORE_LINE: Mark[] = [{ type: 'line', from: { along: ['elbowR', 'wristR'], t: 0.6 }, to: { along: ['elbowR', 'wristR'], t: 1.75 }, dashed: true }];
const label = (text: string): Mark[] => [...FORE_LINE, { type: 'label', at: { joint: 'wristR', dy: 27, dz: 8 }, text, anchor: 'middle' }];

export default (): Record<string, Pose> => ({
  start: pose(startF, 'Bottom: seated, forearms on the thighs, palms down, hands lowered past the knees.'),
  end: pose(endF, 'Top: forearms still on the thighs, backs of the hands lifted up and back about 40°.'),
  'too-heavy-wrong': pose(lifter(-14), 'Top of a rep with too much weight: the hands stay below the forearm line.', label('hand stays low')),
  'too-heavy-right': pose(endF, 'Top of a rep with a light weight: the hands lift clearly above the forearm line.', label('hand lifts high')),
  'forearms-lifting-wrong': pose(lifter(20, [0, 17, -6]), 'Top: forearms lifted off the thighs, elbows bending to swing the dumbbells up.'),
  'forearms-lifting-right': pose(endF, 'Top: forearms on the thighs, only the hands lifted.'),
});
