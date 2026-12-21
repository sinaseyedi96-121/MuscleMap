import type { Pose } from '../../../src/schema/pose';
import { add3, figure, mul3, type Figure } from '../fk3d';

/*
 * Hollow body hold, lying face up, head toward −z. Start: flat on the floor, arms overhead, legs straight. End (the
 * hold): lower back on the floor, head and shoulder blades lifted, straight legs hovering low, arms by the ears.
 * Tucked version: knees over the hips and bent 90°, arms reaching forward beside the thighs.
 */
/** Spine segment angles (lower / mid / upper) as fk3d flexion (the kit adds a standing curve). */
const seg = (a: number, b: number, c: number): [number, number, number] => [a, b - 3.4, c + 5.9];

interface Opt {
  spine: [number, number, number];
  head?: number;
  tilt?: number;
  hip: number;
  knee?: number;
  arms: 'overhead' | 'forward';
  armElev?: number;
}
function lier(o: Opt): Figure {
  const f = figure({ pelvis: [0, 11, 0], pitch: -90 + (o.tilt ?? 0) })
    .spine({ flex: o.spine })
    .head({ flex: o.head ?? 0 })
    .shoulder('both', { protract: 5 })
    .leg('both', { flex: o.hip, knee: o.knee ?? 0, ankle: 38, abd: 0, toeOut: 0 });
  if (o.arms === 'overhead') f.arm('both', { elev: o.armElev ?? 174, plane: 88, elbow: 2 }).palm('both', 'in');
  else {
    // Arms reaching toward the feet, level with the floor, palms down.
    for (const s of ['R', 'L'] as const) {
      const sh = f.j(`shoulder${s}`);
      const out = s === 'R' ? -1 : 1;
      f.armTo(s, add3(sh, mul3([out * 0.08, 0.03, 1], 58)), { pole: [out, 0.2, 0], hand: [0, 0, 1] }).palm(s, 'down');
    }
  }
  return f;
}
const pose = (f: Figure, note: string, camera?: { yaw: number; pitch: number }): Pose => f.pose('side', { note, camera });
/** The near arm hides the face in a pure side view; turn a little toward the feet and look from above. */
const NECK_CAM = { yaw: 55, pitch: 24 };

const FLAT = seg(0, 0, 0);
const HOLLOW = seg(2, 12, 16);
const holdF = lier({ spine: HOLLOW, head: 8, hip: 18, arms: 'overhead' });
const start = pose(lier({ spine: FLAT, head: -6, hip: -4, arms: 'overhead', armElev: 178 }), 'Start: lying flat, arms overhead, legs straight and together.');
const end = pose(holdF, 'The hold: lower back on the floor, shoulder blades and straight legs lifted, arms by the ears.');

const archWrong = pose(lier({ tilt: 24, spine: [-2, -48, 34], head: 6, hip: 34, arms: 'overhead' }), 'Lower back arched well off the floor while the legs and arms are held out.');
const archRight = pose(holdF, 'Lower back pressed into the floor, ribs down.');

const chinWrong = pose(lier({ spine: seg(0, 6, 10), head: 46, hip: 18, arms: 'overhead' }), 'Chin pressed to the chest, neck sharply bent, upper back barely lifted.', NECK_CAM);
const chinRight = pose(holdF, 'Small gap between chin and chest; the upper back does the lifting.', NECK_CAM);

export default (): Record<string, Pose> => ({
  start,
  end,
  'lower-back-arching-wrong': archWrong,
  'lower-back-arching-right': archRight,
  'chin-to-chest-wrong': chinWrong,
  'chin-to-chest-right': chinRight,
  'var-tucked-start': pose(lier({ spine: FLAT, head: -6, hip: 90, knee: 90, arms: 'forward' }), 'Tucked, start: head and shoulders down, knees over the hips, arms beside the body.'),
  'var-tucked-end': pose(lier({ spine: HOLLOW, head: 8, hip: 90, knee: 90, arms: 'forward' }), 'Tucked hold: shoulder blades lifted, knees over the hips, arms reaching toward the feet.'),
});
