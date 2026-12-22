import type { Pose } from '../../../src/schema/pose';
import { pose } from './leg-extension';

/* Leg extension hold, on the leg extension machine: the pad is lifted part of the way and stays there. */
const HOLD = { shin: 25 };
export default (): Record<string, Pose> => ({
  start: pose({ shin: 0 }, 'side', 'Start: knees bent about 90°, pad on the lower shins.'),
  end: pose(HOLD, 'side', 'Hold: pad lifted until the knees are bent about 65°, hips down.'),
  'nearly-straight-wrong': pose({ shin: 78 }, 'side', 'Holding with the knees almost straight.'),
  'nearly-straight-right': pose(HOLD, 'side', 'Holding with the knees well bent.'),
  'hips-lifting-wrong': pose({ shin: 25, lift: 9 }, 'side', 'Hips pushed up off the seat, lower back arched.'),
  'hips-lifting-right': pose(HOLD, 'side', 'Hips down on the seat, hands on the handles.'),
  'var-knee-90-start': pose({ shin: -14 }, 'side', 'Machine arm set further back: knees bent a little past 90°.'),
  'var-knee-90-end': pose({ shin: 0 }, 'side', 'Hold: knees bent about 90°.'),
  'var-knee-60-start': pose({ shin: 0 }, 'side', 'Start: knees bent about 90°.'),
  'var-knee-60-end': pose({ shin: 30 }, 'side', 'Hold: knees bent about 60°.'),
});
