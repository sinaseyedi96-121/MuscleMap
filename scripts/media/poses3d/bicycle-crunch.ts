import type { Pose } from '../../../src/schema/pose';
import { lifter, seg } from './crunch';
import type { Figure } from '../fk3d';

/* Bicycle crunch: shoulders curled up; the left elbow meets the right knee while the left leg reaches out. */
interface S { twist: number; out?: number; low?: number; neck?: boolean; flat?: boolean }
function build(s: S): Figure {
  const t = s.twist;
  const f = lifter({ spine: s.flat ? seg(-14, 14, 18) : seg(3, 13, 18), head: s.neck ? 46 : 8, arms: s.neck ? 'pulling' : 'beside-head', twist: [t * 0.1, t * 0.45, t * 0.45] });
  // Knees over the hips at the start; then the right knee comes in and the left leg reaches out.
  f.legTo('R', s.out ? [-9, 47, 22] : [-9, 52, 44], { foot: [0, 0.3, 1], pole: [0, 1, -0.6] });
  if (s.out) f.legTo('L', [9, s.low ?? 26, 76], { foot: [0, 0.4, 1], pole: [0, 1, 0] });
  else f.legTo('L', [9, 52, 44], { foot: [0, 0.3, 1], pole: [0, 1, -0.6] });
  return f;
}
const CAM = { yaw: 62, pitch: 20 };
const pose = (s: S, note: string): Pose => build(s).pose('side', { note, camera: CAM });
const END: S = { twist: -38, out: 1 };
export default (): Record<string, Pose> => ({
  start: pose({ twist: 0 }, 'Start: shoulders off the floor, both knees over the hips, hands beside the head.'),
  end: pose(END, 'Turn: left shoulder toward the right knee, left leg reaching out.'),
  'pulling-neck-wrong': pose({ ...END, neck: true }, 'Hands pulling the head forward.'),
  'pulling-neck-right': pose(END, 'Hands light beside the head.'),
  'back-arching-wrong': pose({ ...END, flat: true, low: 13 }, 'Lower back arching as the leg drops.'),
  'back-arching-right': pose(END, 'Lower back down, leg only as low as you can control.'),
  'var-leg-high-end': pose({ ...END, low: 48 }, 'Leg reaching out higher.'),
});
