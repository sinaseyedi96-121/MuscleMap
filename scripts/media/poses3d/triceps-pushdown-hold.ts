import type { Pose } from '../../../src/schema/pose';
import { lifter, pose } from './cable-triceps-pushdown';
import { lifter as overhead, pose as overheadPose } from './overhead-cable-triceps-extension';

/* Triceps pushdown hold: the bar is pushed part of the way down and held with the elbows bent about 75°. */
const right = (note: string): Pose => pose(lifter({ elbow: 75 }), 'side', note);
export default (): Record<string, Pose> => ({
  start: pose(lifter({ elbow: 112 }), 'side', 'Start: facing a high pulley, elbows at the sides and well bent.'),
  end: right('Hold: bar pushed part of the way down, elbows bent about 75° at the sides.'),
  'leaning-on-bar-wrong': pose(lifter({ pitch: 14, flex: [2, 8, 15], head: -6, protract: 12, elev: 8, elbow: 70, pelvis: [0, 91, -4] }), 'side', 'Body leaning onto the bar, upper back rounded.'),
  'leaning-on-bar-right': right('Standing tall, only the triceps hold the bar.'),
  'elbows-drifting-wrong': pose(lifter({ elev: 40, elbow: 100 }), 'side', 'Elbows moved forward and up, away from the body.'),
  'elbows-drifting-right': right('Elbows pinned at the sides.'),
  'var-arms-overhead-start': overheadPose(overhead({ elbow: 120 }), 'side', 'Start: facing away from a low pulley, rope behind the head.'),
  'var-arms-overhead-end': overheadPose(overhead({ elbow: 75 }), 'side', 'Hold: arms overhead, elbows bent about 75°.'),
});
