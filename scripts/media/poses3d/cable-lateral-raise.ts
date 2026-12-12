import type { Pose, Prop } from '../../../src/schema/pose';
import { figure, norm3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * One-arm cable lateral raise, right arm working. The cable tower stands on the figure's LEFT (x = 47) with the pulley
 * low beside the left foot, so the cable runs from the low pulley across the front of the body to the right hand.
 * The left hand holds the tower. Start: right hand in front of the left hip, elbow slightly bent. End: right arm out to
 * the side at shoulder height, about 30° in front of straight out (scapular plane), elbow soft.
 */
const TOWER_X = 47;
const LOW = 15;
const HIP = 92;

interface Stand {
  pelvis?: V3;
  roll?: number;
  side?: [number, number, number];
  head?: { flex?: number; side?: number };
  elevateR?: number;
  ankles?: [V3, V3];
}
function stander(s: Stand = {}): Figure {
  const [aR, aL] = s.ankles ?? [[-12, 7, 0], [12, 7, 0]];
  const f = figure({ pelvis: s.pelvis ?? [0, 92.6, -0.5], pitch: 2, roll: s.roll ?? 0 })
    .spine({ flex: 2, side: s.side ?? [0, 0, 0] })
    .head({ flex: -5, ...(s.head ?? {}) })
    .shoulder('R', { elevate: s.elevateR ?? 0 })
    .legTo('R', aR, { foot: 'flat' })
    .legTo('L', aL, { foot: 'flat' });
  return f;
}
/** Left hand on the tower upright, at about chest height. */
function holdTower(f: Figure, y = 118): Figure {
  f.armTo('L', [TOWER_X - 5, y, 2], { pole: [0, -1, -1], hand: [1, 0, 0.3] });
  f.palm('L', 'back'); // wrapped around the front of the upright
  return f;
}
const ARM_TOP = { elev: 86, plane: 28, elbow: 14, rot: 22 };
const ARM_MID = { elev: 48, plane: 30, elbow: 15, rot: 15 };

function tower(pulley: V3): Prop[] {
  return [
    { type: 'frame', from: [TOWER_X, 0, -4], to: [TOWER_X, 212, -4], width: 7 },
    { type: 'box', at: [TOWER_X + 4, 0, -4], size: [24, 3, 40] },
    { type: 'frame', from: [TOWER_X, pulley[1], -4], to: pulley, width: 3 },
    { type: 'cable', from: { mid: ['wristR', 'handR'] }, to: pulley, handle: 'single' },
  ];
}
/** Working hand: palm toward the body while the hand hangs, palms down (thumb a little forward) once the arm is up. */
function workingPalm(f: Figure): Figure {
  const h = norm3(sub3(f.j('handR'), f.j('wristR')));
  return f.palm('R', h[1] < -0.6 ? [0, -0.3, -1] : [0, -1, -0.25]);
}
const make = (f: Figure, view: Pose['view'], note: string, pulley: V3 = [TOWER_X - 5, LOW, 6]): Pose =>
  workingPalm(f).pose(view, { note, props: tower(pulley) });

const startF = holdTower(stander()).armTo('R', [3, 92, 18], { pole: [-0.5, 0, -1], hand: norm3([0.3, -1, 0.2]) });
const endF = holdTower(stander()).arm('R', ARM_TOP);
const start = make(startF, 'front', 'Start: side-on to a low pulley on the left, right hand in front of the left hip, cable across the front of the body.');
const end = make(endF, 'front', 'Top: right arm out to the side at shoulder height, a little in front of the body, elbow softly bent, torso upright.');

// Torso swinging (mid-lift): bent sideways away from the machine, hips shifted toward it.
const swingF = holdTower(stander({ pelvis: [5, 92, -0.5], roll: 6, side: [-6, -6, -4], head: { side: -6 } }), 112).arm('R', ARM_MID);
const swingWrong = make(swingF, 'front', 'Mid-lift: torso bent sideways away from the machine, hips shifted toward it, jerking the handle up.');
const swingRight = make(holdTower(stander()).arm('R', ARM_MID), 'front', 'Mid-lift: torso upright and still, only the arm moving.');

// Shrugging at the top.
const shrugWrong = make(holdTower(stander({ elevateR: 30, head: { side: -5 } })).arm('R', ARM_TOP), 'front', 'Top: right shoulder hiked up toward the ear.');
const shrugRight = make(holdTower(stander({ elevateR: -4 })).arm('R', ARM_TOP), 'front', 'Top: shoulder down, away from the ear, arm at shoulder height.');

// ---- variations (start)
const behindF = holdTower(stander()).armTo('R', [-12, 90, -17], { pole: [-1, 0, 0.3], hand: norm3([0, -1, -0.2]) });
const varBehindEnd = make(holdTower(stander()).arm('R', { ...ARM_TOP, plane: 12 }), 'top', 'Cable behind the body, top: arm out to the side at shoulder height, a little further back than with the cable in front.', [TOWER_X - 5, LOW, -12]);
const varBehind = make(behindF, 'top', 'Cable behind the body, start: right hand beside and behind the right hip, cable running behind the back.', [TOWER_X - 5, LOW, -12]);

// Leaning away: left hand on the tower with a straight arm, body tilted ~15-17° away from it.
const leaner = (right: { elev: number; plane: number; elbow: number; rot: number }) => {
  const dx = 16;
  const f = stander({ pelvis: [-22.2 + dx, 88.8, 0], roll: 15, ankles: [[1 + dx, 7, 0], [8 + dx, 7, 0]] });
  const sh = f.j('shoulderL');
  const d = norm3([TOWER_X - 5 - sh[0], -44, 1]);
  f.armTo('L', [sh[0] + d[0] * 58.8, sh[1] + d[1] * 58.8, sh[2] + d[2] * 58.8], { pole: [0, -1, -1], hand: [0.3, -0.2, 1] });
  f.palm('L', 'out'); // around the upright
  f.arm('R', right);
  return f;
};
const leanF = leaner({ elev: 24, plane: 118, elbow: 12, rot: 0 });
const varLeanEnd = make(leaner({ elev: 100, plane: 25, elbow: 14, rot: 22 }), 'front', 'Leaning away, top: body still tilted away from the tower, right arm raised about level with the floor.');
const varLean = make(leanF, 'front', 'Leaning away, start: left hand holding the tower with a straight arm, body tilted about 15° away from it, right hand across the body.');

const varHip = make(startF, 'front', 'Pulley at hip height, start: the cable runs almost level from the pulley to the hand.', [TOWER_X - 5, HIP, 8]);
const varHipEnd = make(endF, 'front', 'Pulley at hip height, top: arm at shoulder height, the cable running up from the pulley at the hip.', [TOWER_X - 5, HIP, 8]);

export default (): Record<string, Pose> => ({
  start,
  end,
  'torso-swinging-wrong': swingWrong,
  'torso-swinging-right': swingRight,
  'shrugging-wrong': shrugWrong,
  'shrugging-right': shrugRight,
  'var-cable-behind-start': varBehind,
  'var-cable-behind-end': varBehindEnd,
  'var-leaning-away-start': varLean,
  'var-leaning-away-end': varLeanEnd,
  'var-hip-height-pulley-start': varHip,
  'var-hip-height-pulley-end': varHipEnd,
});
