import type { Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure, type V3 } from '../fk3d';

/*
 * Bench dip. A flat bench behind the lifter, running side to side (pad top y = 44, front edge at z = −6). Hands on the
 * front edge beside/behind the hips, fingers forward; feet flat about hip-width, knees about 90° at the top. Torso
 * upright with the back close to the bench. Top: arms straight. Bottom: elbows ~90°, upper arms about level, pointing
 * back, hips lowered close to the bench front; feet unchanged.
 */
const sides = ['R', 'L'] as const;
const sg = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);
const benchAt = (z: number): Prop[] => [
  { type: 'pad', from: [-55, 40, z], to: [55, 40, z], thickness: 8, width: 28, widthAxis: [0, 0, 1] },
  { type: 'frame', from: [-42, 36, z], to: [-42, 0, z], width: 3 },
  { type: 'frame', from: [42, 36, z], to: [42, 0, z], width: 3 },
];
const BENCH = benchAt(-20);
const HAND = (s: 'R' | 'L'): V3 => [sg(s) * 21, 46, -9];
const FEET = 50;

interface Opt {
  pelvis: V3;
  pitch?: number;
  flex?: [number, number, number];
  protract?: number;
  elevate?: number;
  head?: number;
  legs?: (f: Figure) => void;
}
function lifter(o: Opt): Figure {
  const f = figure({ pelvis: o.pelvis, pitch: o.pitch ?? 2 })
    .spine({ flex: o.flex ?? [0, 0, 1] })
    .head({ flex: o.head ?? -4 })
    .shoulder('both', { protract: o.protract ?? -6, elevate: o.elevate ?? -4 });
  if (o.legs) o.legs(f);
  else for (const s of sides) f.legTo(s, [sg(s) * 12, 7, FEET], { foot: 'flat', toeOut: 6, pole: [sg(s) * 0.15, 1, 0.5] });
  for (const s of sides) f.armTo(s, HAND(s), { pole: [sg(s) * 0.15, 0.1, -1], hand: [0, -0.35, 1] });
  // Palms flat on the bench edge, fingers forward.
  f.palm('both', 'down');
  return f;
}
const pose = (f: Figure, note: string, extra: Prop[] = []): Pose => f.pose('side', { note, props: [...BENCH, ...extra] });

const startF = lifter({ pelvis: [0, 52, 4] });
const endF = lifter({ pelvis: [0, 30, 5], pitch: 6 });
const start = pose(startF, 'Top: hands on the bench edge behind the hips, arms straight, knees about 90°, feet flat, back close to the bench.');
const end = pose(endF, 'Bottom: elbows bent about 90°, upper arms about level and pointing back, hips just in front of the bench.');

const deepWrong = pose(lifter({ pelvis: [0, 11, 1], pitch: 4, flex: [0, 14, 20], protract: 16, elevate: 0, head: 6 }), 'Bottom: hips near the floor, elbows bent well past 90°, upper arms pointing steeply up behind, shoulders rolled forward.');
const deepRight = pose(lifter({ pelvis: [0, 21, 6], pitch: 6 }), 'Bottom: upper arms about level with the floor.');

const driftWrong = pose(lifter({ pelvis: [0, 34, 30], pitch: -18, protract: 14, elevate: 6, head: 10 }), 'Bottom: hips 25–30 cm in front of the bench, torso leaning back, shoulders pulled behind the body and rolled forward.');
const driftRight = pose(endF, 'Bottom: hips close to the bench, torso upright, upper arms about level.');

// Legs straight, heels on the floor far in front.
const straightLegs = (y: number, z: number) => (f: Figure) => {
  for (const s of sides) f.legTo(s, [sg(s) * 11, y, z], { foot: [0, 0.75, 0.66], pole: [0, 1, 0.2] });
};
const varStraightStart = pose(lifter({ pelvis: [0, 52, 4], legs: straightLegs(7, 77) }), 'Top with the legs straight, heels on the floor far in front.');
const varStraightEnd = pose(lifter({ pelvis: [0, 30, 5], pitch: 6, legs: straightLegs(7, 77) }), 'Bottom with the legs straight: elbows about 90°, heels still far in front.');
// Heels on a second bench of the same height.
const varElevatedStart = pose(lifter({ pelvis: [0, 52, 4], legs: straightLegs(49, 84) }), 'Top with the legs straight and the heels resting on a second bench of the same height.', benchAt(90));
const varElevatedEnd = pose(lifter({ pelvis: [0, 30, 5], pitch: 6, legs: straightLegs(49, 84) }), 'Bottom with the heels on the second bench: elbows about 90°, hips just in front of the bench.', benchAt(90));

export default (): Record<string, Pose> => ({
  start,
  end,
  'too-deep-wrong': deepWrong,
  'too-deep-right': deepRight,
  'hips-drifting-wrong': driftWrong,
  'hips-drifting-right': driftRight,
  'var-legs-straight-start': varStraightStart,
  'var-legs-straight-end': varStraightEnd,
  'var-feet-elevated-start': varElevatedStart,
  'var-feet-elevated-end': varElevatedEnd,
});
