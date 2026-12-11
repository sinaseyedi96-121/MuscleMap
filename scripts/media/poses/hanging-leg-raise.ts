import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { LEN, add, angDn, legAngles, mix, mul, rot, side, sub, trunk, unit, type V } from '../fk';

/*
 * Hanging knee raise, side view. The bar is seen end-on at y = 225 (as in the pull-up); no floor.
 * Overhand grip a little wider than the shoulders, so the straight arm (59 cm) projects to 58 cm.
 * Each figure is first built with the arm vertical, then turned about the grip until its centre of
 * mass (De Leva segment masses) hangs under the bar: the trunk tips back as the knees come up, and
 * the chest comes forward when the legs drop behind. The swinging figure is turned past that point.
 */
const BAR = 225;
const W: V = [0, BAR - 3.5]; // wrist under the bar
const ARM = Math.sqrt(59 ** 2 - 11 ** 2);
const HAND: V = add(W, mul(unit([3.5, 6.5]), LEN.hand)); // knuckles over the top of the bar

interface Shape {
  lean: [number, number, number];
  head: number;
  sh?: V;
  /** Hip flexion from the pelvis segment, knee flexion, foot angle from the shank (degrees). */
  hip: number;
  knee: number;
  foot: number;
  /** Turn about the grip past the balanced position (degrees, + = body swung forward). */
  swing?: number;
}

// Segment masses in % of body mass (De Leva 1996, male); limbs count twice in the side view.
const MASS = { head: 6.94, upperTrunk: 15.96, midTrunk: 16.33, lowerTrunk: 11.17, upperArm: 2.71, forearm: 1.62, hand: 0.61, thigh: 14.16, shank: 4.33, foot: 1.37 };

function hang(s: Shape) {
  const t = trunk([0, 0], s.lean, s.head, s.sh ?? [0, -4]);
  const d = sub(sub(W, [0, ARM]), t.shoulder);
  const p = (v: V): V => add(v, d);
  const thigh = s.hip - s.lean[0];
  const shank = thigh - s.knee;
  const pelvis = p(t.pelvis);
  const leg = legAngles(pelvis, thigh, shank, shank + s.foot);
  const shoulder = p(t.shoulder);
  const elbow = mix(shoulder, W, LEN.upperArm / 59);
  const j = {
    head: p(t.head),
    neck: p(t.neck),
    thorax: p(t.thorax),
    lumbar: p(t.lumbar),
    pelvis,
    shoulderR: shoulder,
    elbowR: elbow,
    wristR: W,
    hipR: pelvis,
    kneeR: leg.knee,
    ankleR: leg.ankle,
    toeR: leg.toe,
  };
  const parts: [V, number][] = [
    [j.head, MASS.head],
    [mix(j.neck, j.thorax, 0.5), MASS.upperTrunk],
    [mix(j.thorax, j.lumbar, 0.5), MASS.midTrunk],
    [mix(j.lumbar, j.pelvis, 0.5), MASS.lowerTrunk],
    [mix(shoulder, elbow, 0.5), 2 * MASS.upperArm],
    [mix(elbow, W, 0.5), 2 * MASS.forearm],
    [mix(W, HAND, 0.5), 2 * MASS.hand],
    [mix(pelvis, leg.knee, 0.41), 2 * MASS.thigh],
    [mix(leg.knee, leg.ankle, 0.44), 2 * MASS.shank],
    [mix(leg.ankle, leg.toe, 0.5), 2 * MASS.foot],
  ];
  const com = parts.reduce<V>((a, [q, m]) => add(a, mul(q, m / 100)), [0, 0]);
  const turn = -angDn(sub(com, W)) + (s.swing ?? 0);
  const r = (v: V): V => add(W, rot(sub(v, W), turn));
  const out = Object.fromEntries(Object.entries(j).map(([k, v]) => [k, r(v)])) as typeof j;
  return { ...out, handR: HAND };
}

// Bar end-on, held by a beam that runs back to the station's upright behind the lifter.
const BAR_PROPS: Prop[] = [
  { type: 'frame', from: [-75, BAR], to: [2, BAR], width: 3.5 },
  { type: 'frame', from: [-75, BAR + 1.75], to: [-75, 12], width: 4 },
  { type: 'bar', at: [0, BAR], layer: 'front' },
];
function pose(s: Shape, note: string, marks?: (j: ReturnType<typeof hang>) => Mark[]): Pose {
  const j = hang(s);
  return side(j, { note, floor: false, props: BAR_PROPS, ...(marks ? { marks: marks(j) } : {}) });
}
/** Arrow trailing the feet along their swing arc about the bar (+ = forward). */
function swingArrow(j: ReturnType<typeof hang>): Mark[] {
  const r = unit(sub(j.toeR, W));
  const tan = rot(r, 90);
  const o = add(j.toeR, mul(r, 12));
  return [{ type: 'arrow', from: add(o, mul(tan, -34)), to: add(o, mul(tan, -6)) }];
}

const STILL: Shape = { lean: [-3, 0, 2], head: 5, hip: 14, knee: 8, foot: 48 };
const start = pose(STILL, 'Start: still hang, arms straight, shoulders pulled down, legs together just in front of the body.');
const end = pose(
  { lean: [-22, -8, -2], head: 4, hip: 112, knee: 112, foot: 48 },
  'Top: knees lifted toward the chest, pelvis rolled up, lowered slowly from here.',
);

// Swinging: legs flung up with the back arched, the whole body swung forward of the bar.
const swingWrong = pose(
  { lean: [16, 4, -4], head: 0, hip: 82, knee: 40, foot: 40, swing: 22 },
  'Legs thrown forward on a swing, lower back arched, body far off the bar line.',
  swingArrow,
);
const swingRight = pose(
  { lean: [-10, -2, 2], head: 4, hip: 92, knee: 95, foot: 48 },
  'Still hang, knees lifted under control, pelvis slightly rolled up.',
);

const archWrong = pose(
  { lean: [18, 4, -6], head: 2, hip: -16, knee: 10, foot: 44 },
  'Legs dropped behind the body, lower back arched, chest pushed through the arms.',
);
const archRight = pose(
  { lean: [-6, -1, 2], head: 5, hip: 18, knee: 8, foot: 48 },
  'Legs stopped just in front of the body, ribs down, abs braced.',
);

export default (): Record<string, Pose> => ({
  start,
  end,
  'swinging-wrong': swingWrong,
  'swinging-right': swingRight,
  'arching-back-wrong': archWrong,
  'arching-back-right': archRight,
});
