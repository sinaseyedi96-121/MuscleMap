import type { Pose } from '../../../src/schema/pose';
import { pose as standing } from './standing-calf-raise';
import { pose as seated } from './seated-calf-raise';

/* Heavy calf raise hold: up on the balls of the feet, then down until the heels are level, and stay there. */
const HOLD = { foot: 0 };
export default (): Record<string, Pose> => ({
  start: standing({ foot: 28 }, 'side', 'Start: up on the balls of the feet under the pads.'),
  end: standing(HOLD, 'side', 'Hold: heels level with the edge, knees straight but soft.'),
  'holding-at-top-wrong': standing({ foot: 32 }, 'side', 'Holding at the very top, calves fully shortened.'),
  'holding-at-top-right': standing(HOLD, 'side', 'Holding with the heels level.'),
  'knees-bending-wrong': standing({ foot: 0, knee: 38 }, 'side', 'Knees bending as the calves tire.'),
  'knees-bending-right': standing(HOLD, 'side', 'Knees straight but soft.'),
  'var-knee-bent-start': seated({ foot: 28 }, 'side', 'Seated: up on the balls of the feet, pad on the lower thighs.'),
  'var-knee-bent-end': seated(HOLD, 'side', 'Seated hold: heels level with the edge, knees bent about 90°.'),
});
