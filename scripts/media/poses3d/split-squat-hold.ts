import type { Pose } from '../../../src/schema/pose';
import { pose } from './reverse-lunge';

/* Split squat hold: feet stay split (right in front), down until the front knee is bent about 90°, and hold. */
const BACK = { toe: [2.5, -82] as [number, number], footDeg: 52 };
const TOP = { hip: [80, -37] as [number, number], pitch: 2, back: BACK };
const HOLD = { hip: 'bottom' as const, back: BACK };
export default (): Record<string, Pose> => ({
  start: pose(TOP, 'side', 'Start: long split stance, torso tall, a dumbbell in each hand.'),
  end: pose(HOLD, 'side', 'Hold: front knee bent about 90°, back knee just above the floor.'),
  'knee-caving-wrong': pose({ ...HOLD, frontKnee: 'in' }, 'front', 'Front knee falling inward past the foot.'),
  'knee-caving-right': pose(HOLD, 'front', 'Front knee in line with the toes.'),
  'too-high-wrong': pose({ hip: [70, -35], pitch: 2, back: BACK }, 'side', 'Holding too high, front knee not bent enough.'),
  'too-high-right': pose(HOLD, 'side', 'Front knee bent about 90°.'),
  'var-leaning-forward-start': pose({ ...TOP, pitch: 16, head: -8 }, 'side', 'Leaning forward, start.'),
  'var-leaning-forward-end': pose({ ...HOLD, pitch: 32, head: -18 }, 'side', 'Hold: chest over the front thigh, straight back.'),
});
