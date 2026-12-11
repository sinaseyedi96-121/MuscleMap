import type { Pose, Prop } from '../../../src/schema/pose';
import { add, angUp, mul, side, sub, trunk, up, type Trunk, type V } from '../fk';

/*
 * 45° back extension (hyperextension bench). Legs straight at 45°, feet on the platform, heels under the
 * ankle roller, front of the thighs on the hip pad just below the hip crease. Face down, head toward +x.
 * Arms crossed on the chest: the forearm lies across the chest, so it shows short from the side.
 */
const LEG: V = up(45); // ankle → hip
const FRONT: V = [LEG[1], -LEG[0]]; // anterior side of the legs (down-forward)
const BACK: V = mul(FRONT, -1);
const ANKLE: V = [-55, 32];
const KNEE = add(ANKLE, mul(LEG, 43));
const HIP = add(KNEE, mul(LEG, 44));
const TOE = add(add(ANKLE, mul(FRONT, 18.5)), mul(LEG, -5.5));

const along = (s: number, out: number): V => add(add(HIP, mul(LEG, -s)), mul(FRONT, out));
const props: Prop[] = [
  { type: 'pad', from: along(4, 12.5), to: along(28, 12.5), thickness: 9 },
  { type: 'frame', from: along(16, 17), to: [along(16, 17)[0], 0], width: 4 },
  { type: 'roller', at: add(add(ANKLE, mul(LEG, 9)), mul(BACK, 9.5)) },
  { type: 'pad', from: add(add(ANKLE, mul(FRONT, 2)), mul(LEG, -10)), to: add(add(ANKLE, mul(FRONT, 22)), mul(LEG, -10)), thickness: 4 },
  { type: 'frame', from: add(add(ANKLE, mul(FRONT, 12)), mul(LEG, -12)), to: [add(add(ANKLE, mul(FRONT, 12)), mul(LEG, -12))[0], 0], width: 4 },
];

/** Arms crossed on the chest, seen from the side. */
function crossed(t: Trunk) {
  const u = up(angUp(sub(t.neck, t.thorax)));
  const f: V = [u[1], -u[0]];
  const elbow = add(t.shoulder, add(mul(u, -24), mul(f, 13)));
  const wrist = add(t.shoulder, add(mul(u, -4), mul(f, 14)));
  return { elbow, wrist, hand: add(wrist, mul(u, 3)) };
}

function pose(t: Trunk, note: string): Pose {
  const a = crossed(t);
  return side(
    {
      head: t.head,
      neck: t.neck,
      thorax: t.thorax,
      lumbar: t.lumbar,
      pelvis: t.pelvis,
      shoulderR: t.shoulder,
      elbowR: a.elbow,
      wristR: a.wrist,
      handR: a.hand,
      hipR: HIP,
      kneeR: KNEE,
      ankleR: ANKLE,
      toeR: TOE,
    },
    { note, props },
  );
}

// Bottom: hinged about 90° over the pad, back neutral. Top: one straight line from head to heels.
const start = pose(trunk(HIP, [133, 136, 138], 142), 'Bottom: hinged over the pad at the hips, back neutral, arms crossed.');
const LINE = trunk(HIP, [45, 45, 45], 45);
const end = pose(LINE, 'Top: one straight line from head to heels.');

const overWrong = pose(trunk(HIP, [36, 20, 12], 8), 'Top: torso raised above the line of the legs, lower back arched.');
const overRight = pose(LINE, 'Top: body in one straight line from head to heels.');

const crankWrong = pose(trunk(HIP, [45, 45, 45], -18), 'Head tipped back to look forward.');
const crankRight = pose(LINE, 'Head in line with the spine, eyes toward the floor.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'overextending-wrong': overWrong,
  'overextending-right': overRight,
  'neck-cranked-wrong': crankWrong,
  'neck-cranked-right': crankRight,
});
