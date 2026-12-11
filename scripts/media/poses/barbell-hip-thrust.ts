import type { Pose, Prop } from '../../../src/schema/pose';
import { add, arm3, ik, mul, side, sideOf, sub, trunk, unit, type Trunk, type V } from '../fk';

/*
 * Barbell hip thrust, side view: lying figure with the head toward -x. The upper back rests on the edge of a
 * bench seen end-on (edge at [0, 42]); the back pivots on it about 5 cm below the neck. Feet planted where the
 * shins are vertical at the top. The padded bar sits in the hip crease and rides on the pelvis through an
 * `along` point (pelvis→lumbar, 16 cm to the front of the body); large plates drawn behind the lifter so the
 * hips and lower back stay visible. Hands hold the bar.
 */
const EDGE: V = [0, 42];
const ANKLE: V = [93.4, 7];
const TOE: V = [112.4, 3];
const BAR: Prop = { type: 'barbell', at: { along: ['pelvis', 'lumbar'], t: 0, off: -16 }, plates: 'large', layer: 'back' };
const BENCH: Prop[] = [
  { type: 'frame', from: [-15, 34], to: [-15, 0], width: 6 },
  { type: 'pad', from: [-30, 38], to: [0, 38], thickness: 8 },
];

/** Bar centre for a trunk (same rule as the `along` point). */
function barOf(t: Trunk): V {
  const u = unit(sub(t.lumbar, t.pelvis));
  return add(t.pelvis, mul([u[1], -u[0]], 16));
}

function pose(t: Trunk, note: string): Pose {
  const bar = barOf(t);
  // Hands on the bar just outside the hips, elbows bent out to the sides (placed in 3D).
  const hd = unit(sub(bar, t.shoulder));
  const a = arm3([-18.8, t.shoulder[1], t.shoulder[0]], [-28, bar[1] - 4 * hd[1], bar[0] - 4 * hd[0]], [-1, 0.3, 0], [0, hd[1], hd[0]]);
  return side(
    {
      head: t.head,
      neck: t.neck,
      thorax: t.thorax,
      lumbar: t.lumbar,
      pelvis: t.pelvis,
      shoulderR: t.shoulder,
      elbowR: sideOf(a.elbow),
      wristR: sideOf(a.wrist),
      handR: sideOf(a.hand),
      hipR: t.pelvis,
      kneeR: ik(t.pelvis, ANKLE, 44, 43, 1),
      ankleR: ANKLE,
      toeR: TOE,
    },
    { note, props: [...BENCH, BAR] },
  );
}

// Bottom: hips just above the floor, torso about 40° below horizontal, back pivoting on the bench edge.
const BOTTOM = trunk([46.5, 20], [-50, -50, -50], -20, [1, -5]);
// Top: torso level, hips in line with the torso and knees, shins vertical, chin tucked.
const TOP = trunk([EDGE[0] + 49.7, EDGE[1] + 13], [-90, -90, -92], -50, [1, -5]);

const start = pose(BOTTOM, 'Bottom: upper back on the bench edge, hips just above the floor, chin tucked.');
const end = pose(TOP, 'Top: hips in line with the torso and knees, shins vertical, ribs down, chin tucked.');

// Over-arching: hips pushed past straight, lower back arched, ribs flared.
const ARCH = trunk([52, 63], [-80, -115, -105], -70, [1, -5]);
const archWrong = pose(ARCH, 'Top: ribs flared, lower back arched, hips pushed past straight.');
const archRight = pose(TOP, 'Top: ribs down, chin tucked, hips straight in line with the torso.');

// Neck cranked: head thrown back onto the bench, face turned up and back.
const CRANK = trunk([EDGE[0] + 49.7, EDGE[1] + 13], [-90, -90, -92], -100, [1, -5]);
const neckWrong = pose(CRANK, 'Top: head tipped back over the bench, looking behind.');
const neckRight = pose(TOP, 'Top: chin tucked, eyes forward.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'overarching-wrong': archWrong,
  'overarching-right': archRight,
  'neck-cranked-wrong': neckWrong,
  'neck-cranked-right': neckRight,
});
