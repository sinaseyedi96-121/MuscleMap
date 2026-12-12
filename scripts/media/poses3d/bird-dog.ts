import type { Mark, Pose } from '../../../src/schema/pose';
import { figure, type Figure } from '../fk3d';

/*
 * Bird dog on hands and knees, face down, head toward +z. Hands under the shoulders (arms nearly straight), knees under
 * the hips, shins and insteps on the floor, back flat, head in line with the spine. End: right arm reached straight
 * forward and left leg straight back, both about level; back flat, hips level.
 */
const sides = ['R', 'L'] as const;
const sg = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);
const SH_Y = 61;
const HIP_Y = 49;

interface Opt {
  armR?: 'support' | 'reach';
  armL?: 'support' | 'reach';
  legL?: 'support' | { flex: number; abd?: number };
  legR?: 'support';
  flex?: [number, number, number];
  head?: number;
  /** Pelvis turned about the body's long axis (+ lifts the left hip), counter-twisted at the spine. */
  hipTurn?: number;
}
/**
 * fk3d orients a figure by yaw, then pitch, then roll (each about the body's own axes). A turn about the body's long
 * axis after pitching (pitch p, then θ about the new y) is rewritten here in that yaw–pitch–roll order.
 */
function pitchThenTurn(p: number, t: number): { yaw: number; pitch: number; roll: number } {
  const r = Math.PI / 180;
  const [cp, sp, ct, st] = [Math.cos(p * r), Math.sin(p * r), Math.cos(t * r), Math.sin(t * r)];
  // M = Rx(p) · Ry(t)
  const M = [
    [ct, 0, st],
    [sp * st, cp, -sp * ct],
    [-cp * st, sp, cp * ct],
  ];
  const b = Math.asin(-M[1][2]);
  const a = Math.atan2(M[0][2], M[2][2]);
  const c = Math.atan2(M[1][0], M[1][1]);
  return { yaw: a / r, pitch: b / r, roll: c / r };
}
/** All fours: pelvis at HIP_Y, trunk pitched so the shoulders sit at SH_Y. */
function allFours(o: Opt): Figure {
  const build = (pitch: number) =>
    figure({ pelvis: [0, HIP_Y, 0], ...pitchThenTurn(pitch, o.hipTurn ?? 0) })
      .spine({ flex: o.flex ?? [-2, -3.4, 3], twist: o.hipTurn ? [-0.4 * o.hipTurn, -0.4 * o.hipTurn, -0.2 * o.hipTurn] : [0, 0, 0] })
      .head({ flex: o.head ?? -4 })
      .shoulder('both', { protract: 4 });
  let lo = 55;
  let hi = 95;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (build(m).j('shoulderR')[1] > SH_Y) lo = m;
    else hi = m;
  }
  const pitch = (lo + hi) / 2;
  const f = build(pitch);
  const tilt = 90 - pitch; // trunk rise toward the head
  for (const s of sides) {
    const which = s === 'R' ? o.armR : o.armL;
    const sh = f.j(`shoulder${s}`);
    // Reaching arm: thumb up (palm facing in). Supporting hand: flat on the floor, fingers forward.
    if (which === 'reach') f.arm(s, { elev: 180 - tilt, plane: 90, elbow: 2 }).palm(s, 'in');
    else f.armTo(s, [sh[0] * 0.95, 5, sh[2] + 1], { pole: [0, 0.1, -1], hand: [-sg(s) * 0.15, -0.15, 1] }).palm(s, 'down');
  }
  for (const s of sides) {
    const which = s === 'L' ? o.legL : o.legR;
    const hip = f.j(`hip${s}`);
    if (which && which !== 'support') f.leg(s, { flex: which.flex, abd: which.abd ?? 0, knee: 0, ankle: 25, toeOut: 0 });
    else f.legTo(s, [hip[0] * 1.1, 7, hip[2] - 42], { pole: [0, -0.7, 0.75], foot: [0, -0.3, -1] });
  }
  return f;
}
const pose = (f: Figure, view: Pose['view'], note: string, marks?: Mark[], camera?: { yaw: number; pitch: number }): Pose => f.pose(view, { note, marks, camera });
/** From behind and a little above: shows the hip line and a leg drifting out. */
const BEHIND = { yaw: 180, pitch: 28 };

const startF = allFours({});
const tilt = (f: Figure) => {
  const p = f.j('pelvis');
  const n = f.j('neck');
  return (Math.atan2(n[1] - p[1], n[2] - p[2]) * 180) / Math.PI;
};
// Leg level with the floor: hip extension equal to the trunk's rise.
const LEVEL = -tilt(startF);
const endF = allFours({ armR: 'reach', legL: { flex: LEVEL } });
const start = pose(startF, 'side', 'Start: on hands and knees, hands under the shoulders, knees under the hips, back flat, head in line with the spine.');
const end = pose(endF, 'side', 'Right arm reached straight forward and left leg straight back, both about level; back flat, hips level.');

const archWrong = pose(allFours({ armR: 'reach', legL: { flex: LEVEL - 20 }, flex: [-10, -6, 2], head: -24 }), 'side', 'Left leg lifted well above hip height, lower back arched, head up.');
const archRight = pose(endF, 'side', 'Leg at hip height, back flat.');

const HIP_LINE: Mark[] = [{ type: 'line', from: { joint: 'hipR', dx: -26 }, to: { joint: 'hipL', dx: 26 }, dashed: true }];
const rotWrong = pose(allFours({ armR: 'reach', legL: { flex: LEVEL, abd: 18 }, hipTurn: 22 }), 'back', 'Left hip rotated up and out, pelvis tilted, leg drifting out to the side.', HIP_LINE, BEHIND);
const rotRight = pose(endF, 'back', 'Hips level, leg reaching straight back.', HIP_LINE, BEHIND);

// Leg only / arm only: the loop runs from the main start figure to these.
const varLeg = pose(allFours({ legL: { flex: LEVEL } }), 'side', 'Leg only: left leg straight back at hip height, both hands on the floor.');
const varArm = pose(allFours({ armR: 'reach' }), 'side', 'Arm only: right arm reached forward at shoulder height, both knees on the floor.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'back-arching-wrong': archWrong,
  'back-arching-right': archRight,
  'hips-rotating-wrong': rotWrong,
  'hips-rotating-right': rotRight,
  'var-leg-only-end': varLeg,
  'var-arm-only-end': varArm,
});
