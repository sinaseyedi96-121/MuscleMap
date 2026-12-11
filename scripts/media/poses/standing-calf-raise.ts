import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add, arm3, mul, side, sideOf, trunk, up, type Trunk, type V } from '../fk';

/*
 * Standing calf raise machine, side view facing right. Balls of the feet on the back edge of a 12 cm block,
 * heels hanging off behind it; the foot pivots on its front end (the mannequin's foot has no toe joint, so the
 * whole foot tips up from the toe point). Knees straight but soft, body leaning a few degrees forward so it
 * stays over the balls of the feet. Shoulder pads ride on the shoulders (lever to the machine column behind);
 * hands hold the pad handles.
 */
const DEG = Math.PI / 180;
const TOE: V = [19, 15];
const MACHINE: Prop[] = [
  { type: 'box', at: [14, 0], w: 36, h: 12 },
  { type: 'frame', from: [-46, 0], to: [-46, 168], width: 5 },
  { type: 'frame', from: [-46, 150], to: { joint: 'shoulderR', dx: -10, dy: 10 }, width: 4 },
  { type: 'pad', from: { joint: 'shoulderR', dx: -11, dy: 10 }, to: { joint: 'shoulderR', dx: 9, dy: 10 }, thickness: 8, layer: 'front' },
];

/** Ankle with the foot tipped `deg` up from flat (negative = heel below the block's top). */
const ankleAt = (deg: number): V => {
  const a = Math.atan2(4, 19) / DEG + deg;
  return add(TOE, mul([-Math.cos(a * DEG), Math.sin(a * DEG)], 19.4));
};

interface Legs {
  ankle: V;
  knee: V;
  hip: V;
}
function legs(foot: number, shank: number, thigh: number): Legs {
  const ankle = ankleAt(foot);
  const knee = add(ankle, mul(up(shank), 43));
  return { ankle, knee, hip: add(knee, mul(up(thigh), 44)) };
}

function pose(l: Legs, t: Trunk, note: string, marks: Mark[] = []): Pose {
  const s = t.shoulder;
  const a = arm3([-18.8, s[1], s[0]], [-24, s[1] + 2, s[0] + 10], [-0.3, -1, 0.25], [0, 1, 0.2]);
  return side(
    {
      head: t.head,
      neck: t.neck,
      thorax: t.thorax,
      lumbar: t.lumbar,
      pelvis: t.pelvis,
      shoulderR: s,
      elbowR: sideOf(a.elbow),
      wristR: sideOf(a.wrist),
      handR: sideOf(a.hand),
      hipR: l.hip,
      kneeR: l.knee,
      ankleR: l.ankle,
      toeR: TOE,
    },
    { note, props: MACHINE, marks },
  );
}

const TALL = (l: Legs): Trunk => trunk(l.hip, [3, 6, 3], 4, [0, -5]);
const BOTTOM = legs(-20, 5, 3);
const TOP = legs(35, 5, 3);
const start = pose(BOTTOM, TALL(BOTTOM), 'Bottom: heels lowered below the block, calves stretched, knees straight but soft.');
const end = pose(TOP, TALL(TOP), 'Top: risen as high as possible onto the balls of the feet, body tall.');

// Knees locked back (at the top): knee pushed behind the hip–ankle line vs a soft knee. Dashed hip–ankle line.
const LINE: Mark[] = [{ type: 'line', from: 'hipR', to: 'ankleR', dashed: true }];
const LOCKED = legs(35, -4, 6);
const SOFT = legs(35, 7, 1);
const lockWrong = pose(LOCKED, TALL(LOCKED), 'Top: knees bent slightly backward.', LINE);
const lockRight = pose(SOFT, TALL(SOFT), 'Top: knees straight but soft.', LINE);

// Slumped: hips bent back, upper back rounded, head forward, shoulders dropped under the pads.
const SLUMP = legs(35, 6, -8);
const slumpWrong = pose(SLUMP, trunk(SLUMP.hip, [22, 40, 52], 44, [3, -4]), 'Top: upper back rounded, head forward, hips bent.');
const slumpRight = pose(TOP, TALL(TOP), 'Top: standing tall, braced, body in a straight line.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'knees-locked-back-wrong': lockWrong,
  'knees-locked-back-right': lockRight,
  'slumped-back-wrong': slumpWrong,
  'slumped-back-right': slumpRight,
});
