import type { Mark, Pose } from '../../../src/schema/pose';
import { figure, type Figure, type V3 } from '../fk3d';
import type { PoseJoint } from '../../../src/schema/constants';

/*
 * Forearm plank, face down, head toward +z. Elbows on the floor under the shoulders, forearms forward, fists
 * relaxed. Full plank: on forearms and toes (toes tucked), a straight line from head to heels, about 10° above level.
 * Start: the same on forearms and knees (shins lifted), straight from knees to head.
 */
const sides = ['R', 'L'] as const;
const sg = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);

interface Body {
  flex?: [number, number, number];
  head?: number;
  hip?: number;
  knee?: number;
  ankle?: number;
  protract?: number;
}
/**
 * Prone body pitched so that, with `contact` on `at`, the shoulders sit at height `shoulderY`. Then the arms: forearms
 * on the floor (elbows under the shoulders) or straight arms with the hands under the shoulders.
 */
function prone(b: Body, contact: PoseJoint, at: (s: 'R' | 'L') => V3, shoulderY: number, arms: 'forearms' | 'hands'): Figure {
  const build = (pitch: number) => {
    const f = figure({ pelvis: [0, 30, 0], pitch })
      .spine({ flex: b.flex ?? [-1, -2, 4] })
      .head({ flex: b.head ?? -8 })
      .shoulder('both', { protract: b.protract ?? 6 })
      .leg('both', { flex: b.hip ?? 0, knee: b.knee ?? 0, ankle: b.ankle ?? -22, abd: 2, toeOut: 0 });
    f.at(contact, at('R'));
    return f;
  };
  let lo = 55;
  let hi = 90;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (build(mid).j('shoulderR')[1] > shoulderY) lo = mid;
    else hi = mid;
  }
  const f = build((lo + hi) / 2);
  for (const s of sides) {
    const sh = f.j(`shoulder${s}`);
    if (arms === 'forearms') f.armTo(s, [sg(s) * 11, 4, sh[2] + 24], { pole: [sg(s) * 0.2, -1, -0.3], hand: [-sg(s) * 0.2, -0.15, 1] });
    else f.armTo(s, [sh[0] * 0.98, 6.5, sh[2] + 1], { pole: [0, 0, -1], hand: [-sg(s) * 0.1, -0.1, 1] });
  }
  // Hands flat on the floor (palms down, fingers forward) on the forearms and on straight arms.
  f.palm('both', 'down');
  return f;
}
const TOES = (s: 'R' | 'L'): V3 => [sg(s) * 11, 1.5, 0];
const KNEES = (s: 'R' | 'L'): V3 => [sg(s) * 11, 5, 0];
const SH_Y = 37;

const fullF = prone({}, 'toeR', TOES, SH_Y, 'forearms');
const kneelF = prone({ knee: 95, ankle: 10 }, 'kneeR', KNEES, SH_Y, 'forearms');

const LINE: Mark[] = [{ type: 'line', from: { joint: 'ankleR', dy: 0 }, to: { joint: 'shoulderR' }, dashed: true }];
const pose = (f: Figure, note: string, marks?: Mark[]): Pose => f.pose('side', { note, marks });

const start = pose(kneelF, 'Start: on forearms and knees, elbows under the shoulders, body straight from knees to head.');
const end = pose(fullF, 'Full plank: on forearms and toes, straight line from head to heels.');

const sagWrong = pose(prone({ flex: [-12, -6, 2], hip: -10 }, 'toeR', TOES, SH_Y, 'forearms'), 'Hips dropped below the line, lower back arched.', LINE);
const sagRight = pose(fullF, 'Straight line from head to heels, abs and glutes tight.', LINE);

const headWrong = pose(prone({ head: 45 }, 'toeR', TOES, SH_Y, 'forearms'), 'Head hanging toward the floor.');
const headRight = pose(fullF, 'Head in line with the spine, eyes on the floor just in front of the hands.');

// On the hands: like the main animation, from the knees into the full hold.
const varStraightStart = pose(prone({ protract: 8, knee: 95, ankle: 10 }, 'kneeR', KNEES, 64, 'hands'), 'On the hands and knees: arms straight, hands under the shoulders, body straight from knees to head.');
const varStraightEnd = pose(prone({ protract: 8 }, 'toeR', TOES, 64, 'hands'), 'On the hands: arms straight, hands under the shoulders (top of a push-up), body straight from head to heels.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'sagging-hips-wrong': sagWrong,
  'sagging-hips-right': sagRight,
  'head-dropping-wrong': headWrong,
  'head-dropping-right': headRight,
  'var-straight-arms-start': varStraightStart,
  'var-straight-arms-end': varStraightEnd,
});
