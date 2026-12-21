import type { Pose } from '../../../src/schema/pose';
import { figure, type Figure, type V3 } from '../fk3d';

/*
 * Scapular push-up: the top of a push-up with straight arms. Only the shoulder blades move: chest sinks between the
 * arms as they come together (start), then the floor is pushed away and they slide apart around the ribs (end).
 * Same set-up as the push-up: face down, head toward +z, toe tips (or knees) pinned, hands flat under the shoulders.
 */
const WRIST_Y = 4.5;
const HAND_DIR: V3 = [0, -0.2, 1];
const SHOULDER_TOP = WRIST_Y + 58; // straight arms
interface Body {
  flex?: [number, number, number];
  head?: number;
  protract?: number;
  knees?: boolean;
  knee?: number;
}
const TOE: V3 = [-11, 1.2, -120];
const KNEE: V3 = [-11, 5, -70];

function body(pitch: number, b: Body): Figure {
  return figure({ pelvis: [0, 40, 0], pitch })
    .spine({ flex: b.flex ?? [0, 0, 0] })
    .head({ flex: b.head ?? -8 })
    .shoulder('both', { protract: b.protract ?? 0 })
    .leg('both', { knee: b.knee ?? 0, abd: 3, ankle: b.knees ? 58 : -55, toeOut: 0 })
    .at(b.knees ? 'kneeR' : 'toeR', b.knees ? KNEE : TOE);
}
/** Body pitch that puts the shoulders at height `y`; on the knees the shins stay about level on the floor. */
function solve(y: number, b: Body): Figure {
  const at = (p: number) => body(p, b.knees ? { ...b, knee: 93 - p } : b);
  let lo = 20;
  let hi = 115;
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2;
    if (at(m).j('shoulderR')[1] > y) lo = m;
    else hi = m;
  }
  return at((lo + hi) / 2);
}
function plant(f: Figure, w: V3, pole: V3 = [-0.6, 0.4, -1]): Figure {
  f.armTo('R', w, { pole, hand: HAND_DIR });
  f.armTo('L', [-w[0], w[1], w[2]], { pole: [-pole[0], pole[1], pole[2]], hand: HAND_DIR });
  return f.palm('both', 'down');
}
const APART = 24;
const TOGETHER = -20;
const handsFor = (b: Body): V3 => [-21, WRIST_Y, solve(SHOULDER_TOP, b).j('shoulderR')[2]];
const W = handsFor({});
const WK = handsFor({ knees: true });

const CAM = { yaw: 78, pitch: 12 };
const make = (f: Figure, note: string, camera?: { yaw: number; pitch: number }): Pose => f.pose('side', { note, camera });
const startF = () => plant(solve(SHOULDER_TOP, { protract: TOGETHER }), W);
const endF = () => plant(solve(SHOULDER_TOP, { protract: APART, flex: [0, 2, 8] }), W);

export default (): Record<string, Pose> => ({
  start: make(startF(), 'Bottom: arms straight, chest sunk between the shoulders, shoulder blades together.', CAM),
  end: make(endF(), 'Top: arms straight, floor pushed away, shoulder blades spread around the ribs.', CAM),
  'elbows-bending-wrong': make(plant(solve(44, { protract: -6 }), W), 'Bottom: elbows bent, the rep has become a small push-up.'),
  'elbows-bending-right': make(startF(), 'Bottom: elbows straight, only the shoulder blades have moved.'),
  'hips-sagging-wrong': make(plant(solve(SHOULDER_TOP, { protract: APART, flex: [-24, -9, 2], head: 4 }), W), 'Hips sagging below the line from shoulders to heels, lower back arched.'),
  'hips-sagging-right': make(endF(), 'Hips in line with the shoulders and heels, abs and glutes tight.'),
  'var-knees-start': make(plant(solve(SHOULDER_TOP, { knees: true, protract: TOGETHER }), WK), 'On the knees, bottom: arms straight, chest sunk between the shoulders.', CAM),
  'var-knees-end': make(plant(solve(SHOULDER_TOP, { knees: true, protract: APART, flex: [0, 2, 8] }), WK), 'On the knees, top: floor pushed away, shoulder blades spread.', CAM),
  'var-push-up-plus-start': make(plant(solve(16, { protract: TOGETHER / 2 }), W, [-1, 0.4, -1]), 'Push-up plus, bottom: a full push-up, chest just above the floor.', CAM),
  'var-push-up-plus-mid': make(plant(solve(42, {}), W, [-0.8, 0.4, -1]), 'Push-up plus, halfway up.', CAM),
  'var-push-up-plus-end': make(endF(), 'Push-up plus, top: arms straight, then the floor pushed away so the shoulder blades spread.', CAM),
});
