import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure, type V3 } from '../fk3d';

/*
 * Copenhagen plank on the right forearm. Lying on the right side, head toward −x, front facing +z. The top (left) leg
 * lies on a flat bench (top at y = TOP): the ankle in the long-lever version, the knee in the short-lever one; the
 * bottom (right) leg hangs under the bench. The right elbow stays on the floor under the shoulder at the origin.
 * Start: hips low, trunk side-bent up onto the forearm, bottom leg on the floor. End: hips lifted into a straight line,
 * bottom leg raised to the bench. The whole-body roll is solved so the left contact point lies on the bench.
 */
const SH: V3 = [0, 37, 0];
const TOP = 38;

interface Body {
  /** Trunk side bend (+ = up toward the ceiling side, hips below the line). */
  side: number;
  /** Left hip abduction and right hip abduction (− = toward the other leg). */
  abdL: number;
  abdR: number;
  short?: boolean;
  twist?: number;
  shoulder?: { elevate?: number; protract?: number };
  elbowShift?: number;
  head?: number;
  rFlex?: number;
}

function build(b: Body): Figure {
  const make = (roll: number) => {
    const s = b.side;
    const bent = b.short ? 90 : 0;
    const f = figure({ pelvis: [0, 0, 0], roll })
      .spine({ side: [0.35 * s, 0.4 * s, 0.25 * s], twist: b.twist ?? 0 })
      .head({ side: b.head ?? 4 - s * 0.2 })
      .shoulder('R', b.shoulder ?? { elevate: -6 })
      .shoulder('L', { elevate: -4 })
      .leg('L', { abd: b.abdL, knee: bent, ankle: b.short ? 25 : 8, toeOut: 0 })
      .leg('R', { abd: b.abdR, flex: b.rFlex ?? 0, knee: bent, ankle: b.short ? 25 : 8, toeOut: 0 });
    return f.at('shoulderR', SH);
  };
  const contact = b.short ? 'kneeL' : 'ankleL';
  const want = TOP + (b.short ? 6.5 : 5);
  let lo = 40;
  let hi = 125;
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2;
    if (make(m).j(contact)[1] > want) hi = m;
    else lo = m;
  }
  const f = make((lo + hi) / 2);
  const e = b.elbowShift ?? 0;
  f.armTo('R', [SH[0] - e, 4, SH[2] + 25], { pole: [-e / 20, -1, -0.2], hand: [0.15, -0.1, 1] });
  const h = f.j('hipL');
  f.armTo('L', [h[0] - 6, h[1] + 7, h[2] + 4], { pole: [-0.3, 1, -0.6], hand: [0.6, -0.4, 0.6] });
  return f.palm('L', 'down').palm('R', 'down');
}

/** Bench across the legs, its middle under the contact point `x`; long enough to carry the bent shin. */
function bench(x: number, short: boolean): Prop[] {
  const z0 = short ? -62 : -42;
  const z1 = short ? 24 : 42;
  const leg = (z: number): Prop[] => [
    { type: 'frame', from: [x - 11, 0, z], to: [x - 11, TOP - 8, z], width: 3 },
    { type: 'frame', from: [x + 11, 0, z], to: [x + 11, TOP - 8, z], width: 3 },
  ];
  return [{ type: 'pad', from: [x, TOP - 4, z0], to: [x, TOP - 4, z1], thickness: 8, width: 28, widthAxis: [1, 0, 0] }, ...leg(z0 + 6), ...leg(z1 - 6)];
}

const HOLD: Body = { side: 0, abdL: -4, abdR: 6 };
const LOW: Body = { side: 30, abdL: 27, abdR: -13 };
const SHORT_HOLD: Body = { side: 0, abdL: -2, abdR: 6, short: true };
const SHORT_LOW: Body = { side: 34, abdL: 36, abdR: -8, short: true };

const longX = build(HOLD).j('ankleL')[0];
const shortX = build(SHORT_HOLD).j('kneeL')[0];

/** From the head end, where the turn of the chest shows. */
const ROLL_CAM = { yaw: 58, pitch: 14 };
const LINE: Mark[] = [{ type: 'line', from: { mid: ['ankleL', 'ankleR'] }, to: { mid: ['shoulderL', 'shoulderR'] }, dashed: true }];
const pose = (b: Body, note: string, marks?: Mark[], camera?: { yaw: number; pitch: number }): Pose =>
  build(b).pose(camera ? 'three-quarter' : 'front', { note, camera, props: bench(b.short ? shortX : longX, !!b.short), marks });

const start = pose(LOW, 'Start: right forearm on the floor, top ankle on the bench, hips and bottom leg low.');
const end = pose(HOLD, 'Top: hips lifted into a straight line, bottom leg raised toward the bench.');
const sagWrong = pose({ side: 24, abdL: 21, abdR: -5 }, 'Hold: hips sagging below the line from shoulders to feet.', LINE);
const sagRight = pose(HOLD, 'Hold: straight line from shoulders to feet.', LINE);
const rollWrong = pose({ ...HOLD, twist: 60, head: 0 }, 'Hold: chest rolled down toward the floor.', undefined, ROLL_CAM);
const rollRight = pose(HOLD, 'Hold: chest and hips facing straight ahead, top shoulder over the bottom one.', undefined, ROLL_CAM);
const sinkWrong = pose({ ...HOLD, shoulder: { elevate: 22, protract: 12 }, elbowShift: 12, head: 14 }, 'Hold: right shoulder sunk toward the ear, elbow not under it.');
const sinkRight = pose(HOLD, 'Hold: elbow under the shoulder, shoulder pushed away from the ear.');
const shortStart = pose(SHORT_LOW, 'Short lever, start: inside of the top knee on the bench, hips low.');
const shortEnd = pose(SHORT_HOLD, 'Short lever, top: straight line from head to knees, bottom knee raised toward the bench.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'hips-sagging-wrong': sagWrong,
  'hips-sagging-right': sagRight,
  'chest-rolling-wrong': rollWrong,
  'chest-rolling-right': rollRight,
  'shoulder-sinking-wrong': sinkWrong,
  'shoulder-sinking-right': sinkRight,
  'var-short-lever-start': shortStart,
  'var-short-lever-end': shortEnd,
});
