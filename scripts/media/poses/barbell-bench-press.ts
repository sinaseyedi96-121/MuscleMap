import type { Pose, Prop } from '../../../src/schema/pose';
import { add, benchSide, dn, front, ik, mirror, mul, proj, side, sub, trunk, trunkFromNeck, type Trunk, type V } from '../fk';

/*
 * Lifter lying on a flat bench (pad top at y = 44), head toward -x, feet flat on the floor.
 * Hands sit about 24 cm outside the shoulder joints (medium grip). Side view shows the arm's
 * projection: the farther the elbow is out to the side, the shorter the upper arm looks.
 */
const SH: V = [0, -5]; // shoulder blades pulled back onto the bench
const TRUNK = trunk([0, 57], [-79.2, -94.4, -100.5], -84.6, SH); // moderate natural arch
const ANKLE: V = [36, 7];
const TOE: V = [55, 3];
const HAND_OUT = 24;
const BENCH = benchSide(-95, 12, 44, [-82, 0]);
const BAR: Prop = { type: 'barbell', at: { mid: ['wristR', 'handR'] }, plates: 'medium' };

type Arm = { shoulderR: V; elbowR: V; wristR: V; handR: V };

/** Arm reaching the bar at `bar` (bar in the palm, hand along `handDir`), elbow `elbowOut` cm outside the shoulder. */
function arm(shoulder: V, bar: V, elbowOut: number, handDir: V = [0, 1]): Arm {
  const wrist = sub(bar, mul(handDir, 3.75));
  const elbow = ik(shoulder, wrist, proj(33, elbowOut), proj(26, HAND_OUT - elbowOut), -1);
  return { shoulderR: shoulder, elbowR: elbow, wristR: wrist, handR: add(wrist, mul(handDir, 7.5)) };
}

/** Bottom position: forearm vertical, wrist under the bar (or tipped back by `bend` degrees). */
function bottomArm(shoulder: V, bar: V, bend = 0): Arm {
  const dir = dn(180 + bend);
  const wrist = sub(bar, mul(dir, 3.75));
  return { shoulderR: shoulder, elbowR: [wrist[0], wrist[1] - 26], wristR: wrist, handR: add(wrist, mul(dir, 7.5)) };
}

function lifter(a: Arm, note: string, t: Trunk = TRUNK): Pose {
  const { pelvis, lumbar, thorax, neck, head } = t;
  return side(
    { head, neck, thorax, lumbar, pelvis, ...a, hipR: pelvis, kneeR: ik(pelvis, ANKLE, 44, 43, 1), ankleR: ANKLE, toeR: TOE },
    { props: [...BENCH, BAR], note },
  );
}

// Bar positions, relative to the shoulder joint where they move with it.
const rel = (t: Trunk, d: V): V => add(t.shoulder, d);
const TOP: V = [0, 53.8 + 3.75]; // locked out over the shoulders (arm leans out ~22°, so it looks shorter)
const MIDWAY: V = [9, 38.8];
const BOTTOM: V = [-30, 74]; // touching the lower chest

const start = lifter(arm(TRUNK.shoulder, rel(TRUNK, TOP), 13.4), 'Top: arms straight, bar over the shoulders.');
const end = lifter(bottomArm(TRUNK.shoulder, BOTTOM), 'Bottom: bar on the lower chest, forearms vertical, elbows about 45-60° from the torso.');

// Wrists bent back: same bar spot, forearm still vertical, hand tipped about 60° toward the head,
// so the bar sits behind the forearm line.
const bentBack = lifter(bottomArm(TRUNK.shoulder, BOTTOM, 60), 'Bar at the chest, wrists bent back about 60°: the bar sits behind the forearms.');

// Hips lifted into a bridge: base of the neck stays on the bench, pelvis well above the pad, lower back arched hard.
const BRIDGE = trunkFromNeck([-53.6, 54.5], [-80, -122, -116], -85, SH);
const hipsWrong = lifter(arm(BRIDGE.shoulder, rel(BRIDGE, MIDWAY), 20), 'Pressing with the hips lifted off the bench and the lower back arched hard.', BRIDGE);
const hipsRight = lifter(arm(TRUNK.shoulder, rel(TRUNK, MIDWAY), 20), 'Pressing with the hips on the bench and a moderate natural arch.');

// ---- seen from above (front view, no floor): elbow flare at the bottom
const BODY = {
  head: [0, 166] as V,
  neck: [0, 148] as V,
  thorax: [0, 125] as V,
  lumbar: [0, 108] as V,
  pelvis: [0, 93] as V,
  hipR: [-9, 93] as V,
  kneeR: [-16, 50] as V,
  ankleR: [-25, 51] as V,
  toeR: [-27, 41] as V,
};
const SHOULDER_TOP: V = [-18, 145];
function fromAbove(armAngle: number, wrist: V, label: string, note: string): Pose {
  const a = (armAngle * Math.PI) / 180;
  const elbow: V = [SHOULDER_TOP[0] - 33 * Math.sin(a), SHOULDER_TOP[1] - 33 * Math.cos(a)];
  const hand = add(wrist, [0, 2.5]);
  return front(
    {
      ...BODY,
      shoulderR: SHOULDER_TOP,
      elbowR: elbow,
      wristR: wrist,
      handR: hand,
      shoulderL: mirror(SHOULDER_TOP),
      elbowL: mirror(elbow),
      wristL: mirror(wrist),
      handL: mirror(hand),
      hipL: mirror(BODY.hipR),
      kneeL: mirror(BODY.kneeR),
      ankleL: mirror(BODY.ankleR),
      toeL: mirror(BODY.toeR),
    },
    {
      floor: false,
      note,
      props: [
        { type: 'pad', from: [0, 181], to: [0, 74], thickness: 30 },
        { type: 'barbell', at: { mid: ['wristR', 'wristL'] }, plates: 'medium', length: 170 },
      ],
      marks: [
        { type: 'angle', at: 'shoulderL', a: 'elbowL', b: { joint: 'shoulderL', dy: -30 }, label },
        { type: 'label', at: [-84, 174], text: 'Seen from above', anchor: 'start' },
      ],
    },
  );
}
const flaredWrong = fromAbove(91, [-45.5, 146.5], '90°', 'Seen from above, bottom: upper arms straight out to the sides (about 90°), bar over the upper chest and neck.');
const flaredRight = fromAbove(45, [-43, 124.5], '45°', 'Seen from above, bottom: upper arms about 45° from the torso, elbows toward the hips, bar over the lower chest.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'elbows-flared-wrong': flaredWrong,
  'elbows-flared-right': flaredRight,
  'wrists-bent-back-wrong': bentBack,
  'wrists-bent-back-right': end,
  'hips-off-bench-wrong': hipsWrong,
  'hips-off-bench-right': hipsRight,
});
