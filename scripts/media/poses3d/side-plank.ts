import type { Mark, Pose } from '../../../src/schema/pose';
import type { PoseJoint } from '../../../src/schema/constants';
import { figure, type Figure, type V3 } from '../fk3d';

/*
 * Side plank on the right forearm. Lying on the right side, head toward −x, front facing +z (the front camera looks at
 * the lifter's front). Right elbow on the floor under the right shoulder, forearm pointing forward. Legs straight and
 * stacked (left foot on the right). Hold: hips lifted so the body is a straight line from head to feet, about 13°
 * above level, on the right forearm and the side of the right foot; left hand on the hip.
 * Start: same, hips on the floor.
 */
interface Body {
  side?: [number, number, number];
  legR?: { abd?: number; knee?: number; flex?: number; ankle?: number };
  legL?: { abd?: number; knee?: number; flex?: number; ankle?: number };
  shoulderR?: { elevate?: number; protract?: number };
  elbowShift?: number;
  head?: number;
}
const SH_Y = 37;

/** Left hand resting on the left hip (top side), elbow pointing up and back. */
function handOnHip(f: Figure): void {
  const h = f.j('hipL');
  f.armTo('L', [h[0] - 6, h[1] + 7, h[2] + 4], { pole: [-0.3, 1, -0.6], hand: [0.6, -0.4, 0.6] });
  // Left palm resting on the hip; right hand flat on the floor in front of the elbow.
  f.palm('L', 'down').palm('R', 'down');
}

/** Pose solved by bisection on the whole-body roll so the right shoulder sits at SH_Y with `contact` on the floor. */
function sideLying(b: Body, contact: PoseJoint, at: V3): Figure {
  const build = (roll: number) => {
    const f = figure({ pelvis: [0, 20, 0], roll })
      .spine({ side: b.side ?? [0, 0, 0] })
      .head({ side: b.head ?? 4 })
      .shoulder('R', b.shoulderR ?? { elevate: -6 })
      .shoulder('L', { elevate: -4 })
      .leg('R', { abd: b.legR?.abd ?? -2, knee: b.legR?.knee ?? 0, flex: b.legR?.flex ?? 0, ankle: b.legR?.ankle ?? 10, toeOut: 0 })
      .leg('L', { abd: b.legL?.abd ?? -8, knee: b.legL?.knee ?? 0, flex: b.legL?.flex ?? 0, ankle: b.legL?.ankle ?? 10, toeOut: 0 })
      .arm('L', { elev: 12, plane: 0, elbow: 30 });
    f.at(contact, at);
    return f;
  };
  let lo = 40;
  let hi = 100;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (build(mid).j('shoulderR')[1] > SH_Y) lo = mid;
    else hi = mid;
  }
  const f = build((lo + hi) / 2);
  const sh = f.j('shoulderR');
  f.armTo('R', [sh[0] - (b.elbowShift ?? 0), 4, sh[2] + 25], { pole: [-(b.elbowShift ?? 0) / 20, -1, -0.2], hand: [0.15, -0.1, 1] });
  handOnHip(f);
  return f;
}
const FOOT: V3 = [70, 4.5, 0];

const holdF = sideLying({}, 'ankleR', FOOT);
// Start: hips on the floor, trunk side-bent up onto the forearm.
const lyingStart = (knee = 0, ankle = 10): Figure => {
  const build = (s: number) => {
    const f = figure({ pelvis: [0, 20, 0], roll: 90 })
      .spine({ side: [0.3 * s, 0.4 * s, 0.3 * s] })
      .head({ side: 4 - s * 0.2 })
      .shoulder('R', { elevate: -4 })
      .leg('both', { abd: -4, knee, ankle, toeOut: 0 })
      .arm('L', { elev: 12, plane: 0, elbow: 30 });
    f.at('hipR', [9, 11, 0]);
    return f;
  };
  let lo = 0;
  let hi = 60;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (build(mid).j('shoulderR')[1] < SH_Y) lo = mid;
    else hi = mid;
  }
  const f = build((lo + hi) / 2);
  const sh = f.j('shoulderR');
  f.armTo('R', [sh[0], 4, sh[2] + 25], { pole: [0, -1, -0.2], hand: [0.15, -0.1, 1] });
  handOnHip(f);
  return f;
};
const startF = lyingStart();

const LINE: Mark[] = [{ type: 'line', from: 'ankleR', to: 'shoulderR', dashed: true }];
const pose = (f: Figure, note: string, marks?: Mark[]): Pose => f.pose('front', { note, marks });

const start = pose(startF, 'Start: lying on the right side, right forearm on the floor with the elbow under the shoulder, hips on the floor.');
const end = pose(holdF, 'Hold: hips lifted, a straight line from head to feet, on the right forearm and the side of the right foot.');

const sagWrong = pose(sideLying({ side: [20, 12, 4], legR: { abd: 14 }, legL: { abd: -24 } }, 'ankleR', FOOT), 'Hold: hips sagging toward the floor, body bent sideways.', LINE);
const sagRight = pose(holdF, 'Hold: a straight line from head to feet.', LINE);

const sinkWrong = pose(sideLying({ shoulderR: { elevate: 22, protract: 12 }, elbowShift: 12, head: 14 }, 'ankleR', FOOT), 'Hold: right shoulder hiked toward the ear, torso sunk between the shoulder blades, elbow not under the shoulder.');
const sinkRight = pose(holdF, 'Hold: elbow under the shoulder, shoulder pushed away from the ear.');

const varKneesStart = pose(lyingStart(90, 30), 'Knees bent about 90°, start: lying on the right side, hips on the floor, right forearm down.');
const varKnees = pose(sideLying({ legR: { abd: -2, knee: 90, ankle: 30 }, legL: { abd: -8, knee: 90, ankle: 30 } }, 'kneeR', [44, 6, 0]), 'Knees bent about 90°, feet behind: a straight line from head to knees, supported on the right knee.');
// Top leg: the loop starts from the main hold figure and lifts the leg.
const varTopLeg = pose(sideLying({ legL: { abd: 34 } }, 'ankleR', FOOT), 'Hold with the top (left) leg raised about 35° and straight.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'hips-sagging-wrong': sagWrong,
  'hips-sagging-right': sagRight,
  'shoulder-sinking-wrong': sinkWrong,
  'shoulder-sinking-right': sinkRight,
  'var-knees-bent-start': varKneesStart,
  'var-knees-bent-end': varKnees,
  'var-top-leg-lifted-end': varTopLeg,
});
