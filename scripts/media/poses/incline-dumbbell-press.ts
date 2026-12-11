import type { Pose, Prop } from '../../../src/schema/pose';
import { add, front, go, ik, mirror, mul, reach, side, stacked, sub, trunk, trunkFromNeck, unit, type Trunk, type V } from '../fk';

/*
 * Incline bench at 40° (backrest), seat top at about y = 46. Lifter's trunk leans back 50° from vertical,
 * feet flat on the floor. Dumbbells held palms forward, so the side view sees them end-on.
 */
const LEAN = -50;
const SH: V = [0, -5]; // shoulder blades pulled back onto the pad
const T = trunk([0, 58], [LEAN, LEAN + 3.4, LEAN - 2.5], LEAN + 4, SH);
const ANKLE: V = [42, 7];
const TOE: V = [61, 3];

// Backrest: its surface touches the upper back (14 cm behind the thorax line), pad centre 4 cm further back.
const tDir = unit(sub(T.neck, T.pelvis));
const back: V = [-tDir[1], tDir[0]]; // posterior direction (from the chest toward the pad)
const padStart = go(add(T.thorax, mul(back, 18)), -38, tDir);
const padEnd = go(padStart, 102, tDir);
const BENCH: Prop[] = [
  { type: 'frame', from: go(padStart, 55, tDir), to: [go(padStart, 55, tDir)[0], 0], width: 3 },
  { type: 'frame', from: [20, 40], to: [20, 0], width: 3 },
  { type: 'frame', from: [-16, 40], to: [-16, 0], width: 3 },
  { type: 'pad', from: [-18, 42], to: [26, 43.5], thickness: 8 },
  { type: 'pad', from: padStart, to: padEnd, thickness: 8 },
];
const DB: Prop = { type: 'dumbbell', at: { mid: ['wristR', 'handR'] }, orientation: 'end' };

function lifter(t: Trunk, a: { elbow: V; wrist: V; hand: V }, note: string): Pose {
  const { head, neck, thorax, lumbar, pelvis } = t;
  return side(
    {
      head,
      neck,
      thorax,
      lumbar,
      pelvis,
      shoulderR: t.shoulder,
      elbowR: a.elbow,
      wristR: a.wrist,
      handR: a.hand,
      hipR: pelvis,
      kneeR: ik(pelvis, ANKLE, 44, 43, 1),
      ankleR: ANKLE,
      toeR: TOE,
    },
    { props: [...BENCH, DB], note },
  );
}

const S = T.shoulder;
const start = lifter(T, reach(S, add(S, [0, 58.4 + 3.75]), { elbowOut: 3, handOut: 5 }), 'Top: arms straight, dumbbells over the shoulders.');
// Bottom: dumbbells beside the upper chest, forearms vertical, elbows about 45° from the torso and just below it.
const BOTTOM = add(S, [10.6, 6.4]);
const end = lifter(T, stacked(BOTTOM), 'Bottom: dumbbells beside the upper chest, forearms vertical.');

// Arching off the bench: hips pushed up off the seat, lower back arched away from the pad,
// upper body slid a little up the backrest.
const ARCH = trunkFromNeck(go(T.neck, 6, tDir), [-22, -84, LEAN - 2.5], LEAN + 4, SH);
const MID: V = [5.3, 34.3];
const archWrong = lifter(ARCH, reach(ARCH.shoulder, add(ARCH.shoulder, MID), { elbowOut: 12, handOut: 14 }), 'Pressing with the hips lifted off the seat and the lower back arched off the pad.');
const archRight = lifter(T, reach(S, add(S, MID), { elbowOut: 12, handOut: 14 }), 'Pressing with the hips on the seat and the back on the pad, natural curve.');

// ---- facing the lifter (front view): heights come from the side-view body above, plus lateral offsets.
// Each elbow is placed in 3D: `spread` degrees out from the torso in the chest plane, `drop` degrees behind it;
// forearms stay vertical in the room, dumbbells palms forward (seen from the side, so drawn in profile).
const ANT: V = [tDir[1], -tDir[0]]; // anterior direction of the trunk
const KNEE = ik(T.pelvis, ANKLE, 44, 43, 1);
function facing(spread: number, drop: number, label: string, note: string): Pose {
  const r = Math.PI / 180;
  const along = -33 * Math.cos(drop * r) * Math.cos(spread * r);
  const elbowXY = add(S, add(mul(tDir, along), mul(ANT, -33 * Math.sin(drop * r))));
  const out = 18 + 33 * Math.cos(drop * r) * Math.sin(spread * r);
  const R = {
    shoulderR: [-18, S[1]] as V,
    elbowR: [-out, elbowXY[1]] as V,
    wristR: [-out, elbowXY[1] + 26] as V,
    handR: [-out, elbowXY[1] + 33.5] as V,
    hipR: [-9, T.pelvis[1]] as V,
    kneeR: [-13, KNEE[1]] as V,
    ankleR: [-15, 7] as V,
    toeR: [-17, 2] as V,
  };
  return front(
    {
      head: [0, T.head[1]],
      neck: [0, T.neck[1]],
      thorax: [0, T.thorax[1]],
      lumbar: [0, T.lumbar[1]],
      pelvis: [0, T.pelvis[1]],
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
        { type: 'frame', from: [-12, 40], to: [-12, 0], width: 3 },
        { type: 'frame', from: [12, 40], to: [12, 0], width: 3 },
        { type: 'pad', from: [0, 46], to: [0, padEnd[1] + 4], thickness: 28 },
        { type: 'pad', from: [-17, 42], to: [17, 42], thickness: 8 },
        { type: 'dumbbell', at: { mid: ['wristR', 'handR'] }, orientation: 'side' },
        { type: 'dumbbell', at: { mid: ['wristL', 'handL'] }, orientation: 'side' },
      ],
      marks: [{ type: 'angle', at: 'shoulderL', a: 'elbowL', b: { joint: 'shoulderL', dy: -30 }, label }],
    },
  );
}
const flaredWrong = facing(90, 10, '90°', 'Facing the lifter on the incline bench, bottom: upper arms straight out to the sides (about 90°), forearms vertical.');
const flaredRight = facing(45, 25, '45°', 'Facing the lifter on the incline bench, bottom: upper arms about 45° from the torso, elbows slightly in front, forearms vertical.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'elbows-flared-wrong': flaredWrong,
  'elbows-flared-right': flaredRight,
  'arching-off-bench-wrong': archWrong,
  'arching-off-bench-right': archRight,
});

