import type { Pose } from '../../../src/schema/pose';
import type { Figure } from '../fk3d';
import { curl, hang, lifter, pose } from './dumbbell-curl';

/* Biceps curl hold: dumbbells curled until the forearms are level, elbows at the sides, and held there. */
const LEVEL = curl(5, 85);
const bentWrists = (f: Figure): void => {
  f.arm('both', { elev: 5, plane: 82, elbow: 85, hand: [0, -0.85, 0.53] });
};
const thumbsUp = (f: Figure): Figure => f.palm('both', 'neutral');
const right = (note: string): Pose => pose(lifter(LEVEL), 'side', note);
export default (): Record<string, Pose> => ({
  start: pose(lifter(hang()), 'side', 'Start: standing tall, arms at the sides, palms facing forward.'),
  end: right('Hold: forearms level with the floor, elbows at the sides, palms up.'),
  'arms-sinking-wrong': pose(lifter(curl(3, 32)), 'side', 'Arms sinking toward straight while still holding on.'),
  'arms-sinking-right': right('Forearms stay level.'),
  'leaning-back-wrong': pose(lifter(curl(14, 88), { pelvis: [0, 91.5, 4], pitch: -10, flex: [-8, -4, 0], head: 6 }), 'side', 'Leaning back with the lower back arched to balance the weight.'),
  'leaning-back-right': right('Standing tall, ribs down.'),
  'wrists-bending-wrong': pose(lifter(bentWrists), 'side', 'Wrists bent back, knuckles dropping below the forearms.'),
  'wrists-bending-right': right('Knuckles in line with the forearms.'),
  'var-thumbs-up-start': pose(thumbsUp(lifter(hang(24, 2))), 'side', 'Start: palms facing the thighs.', { pref: [0, 0, 1] }),
  'var-thumbs-up-end': pose(thumbsUp(lifter(LEVEL)), 'side', 'Hold: forearms level, thumbs up.', { pref: [0, 1, 0] }),
});
