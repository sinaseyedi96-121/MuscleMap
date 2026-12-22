import type { Pose } from '../../../src/schema/pose';
import { elbowIn, raised } from './cable-external-rotation';

/* External rotation hold, right arm: the forearm points straight ahead and the cuff keeps the cable from turning it in. */
const CAM = { yaw: 15, pitch: 34 };
const right = (note: string, view: Pose['view'] = 'front'): Pose => elbowIn(0, {}, view, note, view === 'front' ? CAM : undefined);
export default (): Record<string, Pose> => ({
  start: elbowIn(-45, {}, 'front', 'Start: elbow at the side, forearm across the stomach.', CAM),
  end: right('Hold: elbow at the side, forearm pointing straight ahead.'),
  'elbow-leaving-side-wrong': elbowIn(0, { gap: 22 }, 'front', 'Elbow lifted away from the side.', CAM),
  'elbow-leaving-side-right': right('Elbow close to the side.'),
  'body-turning-wrong': elbowIn(0, { twist: -36 }, 'top', 'Seen from above: the upper body turned away from the cable.'),
  'body-turning-right': right('Seen from above: chest facing ahead.', 'top'),
  'var-arm-raised-start': raised(20, 'Arm raised, start: upper arm at shoulder height, forearm pointing forward.'),
  'var-arm-raised-end': raised(82, 'Arm raised, hold: upper arm at shoulder height, forearm pointing up.'),
});
