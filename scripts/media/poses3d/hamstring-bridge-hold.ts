import type { Pose } from '../../../src/schema/pose';
import { solve } from './glute-bridge';
import type { Figure } from '../fk3d';

/* Long-lever bridge hold on the heels: the glute bridge figure with the feet far away and the toes up. */
const Z = 70;
const pose = (f: Figure, note: string): Pose => f.pose('side', { note });
const HOLD = { hips: 'line', ankleZ: Z, heels: true } as const;
export default (): Record<string, Pose> => ({
  start: pose(solve({ hips: 'flat', ankleZ: Z, heels: true }), 'Start: lying face up, heels far from the hips, toes up.'),
  end: pose(solve(HOLD), 'Hold: hips in line with shoulders and knees, weight on the heels.'),
  'hips-sagging-wrong': pose(solve({ hips: 15, ankleZ: Z, heels: true }), 'Hips sagging toward the floor.'),
  'hips-sagging-right': pose(solve(HOLD), 'Hips in line with shoulders and knees.'),
  'over-arching-wrong': pose(solve({ hips: 33, ankleZ: Z - 4, heels: true, spine: [-22, -14, 0] }), 'Belly pushed up, lower back arched.'),
  'over-arching-right': pose(solve(HOLD), 'Ribs down, straight line.'),
  'var-one-leg-start': pose(solve(HOLD), 'Two-leg hold before lifting one foot.'),
  'var-one-leg-end': pose(solve({ ...HOLD, liftL: { flex: 4, knee: 4, ankle: 0 } }), 'Left leg lifted, right heel holding.'),
});
