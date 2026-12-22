import type { Pose, Prop } from '../../../src/schema/pose';
import type { Figure } from '../fk3d';
import { hang, neckForReach, barProps, type Grip, type Hang } from './pull-up';

/* Dead hang on the pull-up bar. Start: hands on the bar, feet still on a box in front. Hold: feet lifted off. */
const BASE: Omit<Hang, 'neck'> & { z: number } = { z: 0, elevate: 10, hipFlex: 4, knee: 6 };
const BOX: Prop = { type: 'box', at: [0, 0, 40], size: [56, 34, 36] };
const at = (o: Partial<typeof BASE>, grip: Grip = 'overhand', reach = 57.9): Figure => {
  const h = { ...BASE, ...o };
  return hang({ ...h, neck: [neckForReach(h, reach, grip), h.z] }, grip);
};
const pose = (f: Figure, note: string, grip: Grip = 'overhand', view: Pose['view'] = 'three-quarter'): Pose => f.pose(view, { note, floor: true, props: [...barProps(grip), BOX] });
const start = (g: Grip = 'overhand') => {
  const f = at({ hipFlex: 32, knee: 30 }, g, 56);
  for (const s of ['R', 'L'] as const) f.legTo(s, [s === 'R' ? -10 : 10, 41, 36], { foot: 'flat', pole: [0, 0.4, 1] });
  return f;
};

export default (): Record<string, Pose> => ({
  start: pose(start(), 'Start: hands on the bar, feet still on a box.'),
  end: pose(at({}), 'Hold: hanging still with straight arms.'),
  'swinging-wrong': pose(at({ pitch: 24, spine: [-8, -6, 0], hipFlex: -14, knee: 30, z: 8 }), 'Body swinging, back arched.', 'overhand', 'side'),
  'swinging-right': pose(at({}), 'Body still, ribs down.', 'overhand', 'side'),
  'bent-elbows-wrong': pose(at({ elevate: 0 }, 'overhand', 47), 'Elbows half bent.', 'overhand', 'front'),
  'bent-elbows-right': pose(at({}), 'Arms straight.', 'overhand', 'front'),
  'var-underhand-start': pose(start('underhand'), 'Underhand grip, feet on the box.', 'underhand'),
  'var-underhand-end': pose(at({}, 'underhand'), 'Underhand grip, hanging.', 'underhand'),
});
