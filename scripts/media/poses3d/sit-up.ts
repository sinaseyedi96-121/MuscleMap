import type { Pose, Prop } from '../../../src/schema/pose';
import { lifter, seg } from './crunch';
import type { Figure } from '../fk3d';

/* Sit-up: the crunch figure carried on until the torso is upright (the pelvis turns too). */
const pose = (f: Figure, note: string, props?: Prop[]): Pose => f.pose('side', { note, props });
const TOP = { spine: seg(12, 14, 14), head: 8, pitch: -28 };
const ROLLER: Prop[] = [{ type: 'roller', at: [0, 16, 58], r: 5, length: 46 }, { type: 'frame', from: [-23, 16, 58], to: [-23, 0, 58] }, { type: 'frame', from: [23, 16, 58], to: [23, 0, 58] }];
const start = lifter({ spine: seg(0, 0, 0), head: -6 });
const feetUp = (f: Figure): Figure => { for (const s of ['R', 'L'] as const) f.legTo(s, [s === 'R' ? -13 : 13, 24, 56], { foot: [0, 0.35, 0.9], pole: [0, 1, 0.3] }); return f; };
export default (): Record<string, Pose> => ({
  start: pose(start, 'Start: lying face up, knees bent, feet flat, arms crossed on the chest.'),
  mid: pose(lifter({ spine: seg(10, 16, 18), head: 8, pitch: -70 }), 'Halfway: shoulders and back curled off the floor.'),
  end: pose(lifter(TOP), 'Top: torso close to the thighs, feet still flat.'),
  'pulling-neck-wrong': pose(lifter({ spine: seg(10, 16, 18), head: 48, pitch: -62, arms: 'pulling' }), 'Hands pulling the head forward.'),
  'pulling-neck-right': pose(lifter({ spine: seg(10, 16, 18), head: 8, pitch: -62 }), 'Head in line with the upper back.'),
  'feet-lifting-wrong': pose(feetUp(lifter({ spine: seg(4, 6, 8), head: 4, pitch: -62 })), 'Feet flying up, torso thrown forward.'),
  'feet-lifting-right': pose(lifter({ spine: seg(10, 16, 18), head: 8, pitch: -62 }), 'Feet down, back curling up.'),
  'var-anchored-start': pose(start, 'Feet hooked under a pad, start.', ROLLER),
  'var-anchored-end': pose(lifter(TOP), 'Feet hooked under a pad, top.', ROLLER),
});
