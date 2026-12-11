import type { Pose, Prop } from '../../../src/schema/pose';
import { add, angUp, arm3, front, frontOf, mirror, side, sideOf, sub, trunk, up, type Trunk, type V, type V3 } from '../fk';

/*
 * Wide-grip lat pulldown, seated with the thighs under the roller, feet flat.
 * The body is built in the side view (x = forward); the front view takes its heights from it.
 * Arms are placed in 3D (x = front view's x with the figure's right side negative, y up, z = side view's x).
 * Bar: end-on circle at the hands in the side view, a long bar across the hands in the front view.
 * The cable runs from the middle of the bar to the pulley above; drawn behind the body so it never crosses the face.
 */
const PELVIS: V = [0, 56];
const KNEE: V = [43.6, 50.2];
const ANKLE: V = [46, 7];
const TOE: V = [65, 3];
const GRIP_X = -40; // right hand, front view
const PULLEY_SIDE: V = [8, 195]; // drawn just above the bar's top position, so the figure stays large

/** Point `along` cm up the trunk from `from` and `out` cm in front of it (trunk direction from pelvis→neck lean). */
function onTrunk(t: Trunk, from: V, along: number, out: number): V {
  const u = up(angUp(sub(t.neck, t.pelvis)));
  const f: V = [u[1], -u[0]];
  return add(from, add([u[0] * along, u[1] * along], [f[0] * out, f[1] * out]));
}

interface Setup {
  t: Trunk;
  /** Right wrist in the side view (x forward, y up). */
  wrist: V;
  pole: V3;
}
function arms(s: Setup) {
  const sh: V3 = [-18.8, s.t.shoulder[1], s.t.shoulder[0]];
  const w: V3 = [GRIP_X, s.wrist[1], s.wrist[0]];
  return { sh, ...arm3(sh, w, s.pole, [0, 1, 0.15]) };
}

// ---- side view
const sideProps = (): Prop[] => [
  { type: 'frame', from: [-4, 40], to: [-4, 0], width: 4 },
  { type: 'pad', from: [-24, 44], to: [18, 44], thickness: 8 },
  { type: 'roller', at: [36, 63.5] },
  { type: 'cable', from: { mid: ['wristR', 'handR'] }, to: PULLEY_SIDE, handle: 'none', layer: 'back' },
  { type: 'bar', at: { mid: ['wristR', 'handR'] }, layer: 'front' },
];
function sidePose(s: Setup, note: string): Pose {
  const a = arms(s);
  return side(
    {
      head: s.t.head,
      neck: s.t.neck,
      thorax: s.t.thorax,
      lumbar: s.t.lumbar,
      pelvis: s.t.pelvis,
      shoulderR: s.t.shoulder,
      elbowR: sideOf(a.elbow),
      wristR: sideOf(a.wrist),
      handR: sideOf(a.hand),
      hipR: PELVIS,
      kneeR: KNEE,
      ankleR: ANKLE,
      toeR: TOE,
    },
    { note, props: sideProps() },
  );
}

// ---- front view, heights from the side-view body
function frontPose(s: Setup, note: string): Pose {
  const a = arms(s);
  const R = {
    shoulderR: frontOf(a.sh),
    elbowR: frontOf(a.elbow),
    wristR: frontOf(a.wrist),
    handR: frontOf(a.hand),
    hipR: [-9, PELVIS[1]] as V,
    kneeR: [-14, KNEE[1]] as V,
    ankleR: [-14, ANKLE[1]] as V,
    toeR: [-16, 2] as V,
  };
  return front(
    {
      head: [0, s.t.head[1]],
      neck: [0, s.t.neck[1]],
      thorax: [0, s.t.thorax[1]],
      lumbar: [0, s.t.lumbar[1]],
      pelvis: [0, PELVIS[1]],
      ...R,
      shoulderL: mirror(R.shoulderR),
      elbowL: mirror(R.elbowR),
      wristL: mirror(R.wristR),
      handL: mirror(R.handR),
      hipL: mirror(R.hipR),
      kneeL: mirror(R.kneeR),
      ankleL: mirror(R.ankleR),
      toeL: mirror(R.toeR),
    },
    {
      note,
      props: [
        { type: 'frame', from: [0, 40], to: [0, 0], width: 4 },
        { type: 'pad', from: [-22, 44], to: [22, 44], thickness: 8 },
        { type: 'pad', from: [-26, 63.5], to: [26, 63.5], thickness: 12, layer: 'front' },
        { type: 'cable', from: { mid: ['handR', 'handL'] }, to: [0, 195], handle: 'none', layer: 'back' },
        { type: 'frame', from: { mid: ['wristR', 'handR'], dx: -16 }, to: { mid: ['wristL', 'handL'], dx: 16 }, width: 3, layer: 'front' },
      ],
    },
  );
}

// Start: arms extended overhead, slight lean back. End: bar at the upper chest, lean back about 15°.
const START: Setup = { t: trunk(PELVIS, [-5, -4, -3], -2, [0, -3]), wrist: [0, 0], pole: [-1, -0.2, -0.2] };
START.wrist = add(START.t.shoulder, [9, 54.3]); // 58.9 cm from the shoulder in 3D: arm almost straight
const END_T = trunk(PELVIS, [-15, -15, -12], -8, [-1, -5]);
const END: Setup = { t: END_T, wrist: onTrunk(END_T, END_T.neck, -13, 15), pole: [-0.5, -1, -0.25] };

const start = frontPose(START, 'Start: arms straight overhead holding the bar wide, thighs under the pad.');
const end = frontPose(END, 'End: bar pulled to the upper chest, elbows down and out, shoulders down.');

// Behind the neck: torso upright, head pushed forward, bar behind the head at the base of the neck.
const BEHIND_T = trunk(PELVIS, [2, 4, 8], 34, [-2, -4]);
const behindWrong = sidePose(
  { t: BEHIND_T, wrist: add(BEHIND_T.neck, [-13, 2]), pole: [-0.4, -1, -0.6] },
  'Bar pulled down behind the head, head pushed forward, elbows behind the body.',
);
const chestRight = sidePose(END, 'Bar pulled to the upper chest, torso leaning back slightly (about 15°).');

// Leaning far back: torso about 45° back with the lower back arched, bar at the stomach.
const LEAN_T = trunk(PELVIS, [-24, -48, -56], -38, [-1, -5]);
const leanWrong = sidePose(
  { t: LEAN_T, wrist: onTrunk(LEAN_T, LEAN_T.lumbar, 6, 16), pole: [-0.5, -1, -0.4] },
  'Torso leaning back about 45°, lower back arched, bar at the stomach.',
);
const leanRight = sidePose(END, 'Small lean back (about 15°), torso still, bar at the upper chest.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'behind-the-neck-wrong': behindWrong,
  'behind-the-neck-right': chestRight,
  'leaning-far-back-wrong': leanWrong,
  'leaning-far-back-right': leanRight,
});
