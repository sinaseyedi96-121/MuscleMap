import type { Pose, Prop } from '../../../src/schema/pose';
import { dist, HEAD_UPRIGHT, ik, side, trunk, trunkAt, UPRIGHT, type Trunk, type V } from '../fk';

/*
 * Romanian deadlift with medium plates (the bar never touches the floor; smaller plates keep the legs
 * and the bar path visible), side view facing right. Feet flat (ankle x = 0, toes x = 19,
 * mid-foot about x = 8). Arms hang straight from the shoulders to the bar, shoulders a few cm in front of
 * it. Each pose is solved from the bar: the trunk lean is found so the knees keep the same small bend
 * (the RDL is a hip hinge with the knees nearly still), then the knee follows by IK.
 */
const ANKLE: V = [0, 7];
const TOE: V = [19, 3];
const DEG = Math.PI / 180;
const BAR_PROP: Prop = { type: 'barbell', at: { mid: ['wristR', 'handR'] }, plates: 'medium' };

interface Body {
  t: Trunk;
  knee: V;
  wrist: V;
  elbow: V;
}

/** Knee bend in degrees (0 = straight) for a hip at `hip` over the fixed ankle. */
function flexion(hip: V): number {
  const d = dist(hip, ANKLE);
  const c = (44 * 44 + 43 * 43 - d * d) / (2 * 44 * 43);
  return 180 - Math.acos(Math.max(-1, Math.min(1, c))) / DEG;
}

/** Body from the bar: arms straight, shoulder `ahead` cm in front of the wrist, lean solved for the knee bend `flex`. */
function fromBar(bar: V, ahead: number, bend: [number, number, number], head: number, flex: number, sh: V = [1, -5]): Body {
  const wrist: V = [bar[0], bar[1] + 3.75];
  const shoulder: V = [wrist[0] + ahead, wrist[1] + Math.sqrt(58.9 * 58.9 - ahead * ahead)];
  const trunkFor = (m: number) => trunkAt(shoulder, [m + bend[0], m + bend[1], m + bend[2]], m + head, sh);
  let lo = 0;
  let hi = 95;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    // More lean puts the hips further back and up, which straightens the knees.
    if (flexion(trunkFor(m).pelvis) > flex) lo = m;
    else hi = m;
  }
  const t = trunkFor((lo + hi) / 2);
  const knee = ik(t.pelvis, ANKLE, 44, 43, 1);
  return { t, knee, wrist, elbow: [wrist[0] + (ahead * 26) / 59, wrist[1] + (26 * (shoulder[1] - wrist[1])) / 59] };
}

/** x of the front of the legs at height y (thigh 16 cm thick, shank 11.5 cm). */
function legFront(b: Body, y: number): number {
  const [top, bottom, hw] = y >= b.knee[1] ? [b.t.pelvis, b.knee, 8] : [b.knee, ANKLE, 5.75];
  const f = (y - bottom[1]) / (top[1] - bottom[1]);
  const x = bottom[0] + f * (top[0] - bottom[0]);
  const c = Math.abs(top[1] - bottom[1]) / Math.hypot(top[0] - bottom[0], top[1] - bottom[1]);
  return x + hw / c;
}

/** Bar touching the legs at height y: solve, then move the bar to the leg surface and solve again. */
function onLegs(y: number, ahead: number, bend: [number, number, number], head: number, flex: number, gap = 2): Body {
  let b = fromBar([10, y], ahead, bend, head, flex);
  for (let i = 0; i < 4; i++) b = fromBar([legFront(b, y) + gap, y], ahead, bend, head, flex);
  return b;
}

function pose(b: Body, note: string): Pose {
  return side(
    {
      head: b.t.head,
      neck: b.t.neck,
      thorax: b.t.thorax,
      lumbar: b.t.lumbar,
      pelvis: b.t.pelvis,
      shoulderR: b.t.shoulder,
      elbowR: b.elbow,
      wristR: b.wrist,
      handR: [b.wrist[0] + 0.3, b.wrist[1] - 7.5],
      hipR: b.t.pelvis,
      kneeR: b.knee,
      ankleR: ANKLE,
      toeR: TOE,
    },
    { note, props: [BAR_PROP] },
  );
}

// Top: standing tall, knees unlocked, bar against the thighs.
const TOP_T = trunk([0, 93], UPRIGHT, HEAD_UPRIGHT, [0, -5]);
const topWrist: V = [8.5, TOP_T.shoulder[1] - Math.sqrt(58.9 * 58.9 - 7.5 * 7.5)];
const TOP: Body = {
  t: TOP_T,
  knee: ik([0, 93], ANKLE, 44, 43, 1),
  wrist: topWrist,
  elbow: [TOP_T.shoulder[0] + (7.5 * 33) / 58.9, TOP_T.shoulder[1] - (33 * (TOP_T.shoulder[1] - topWrist[1])) / 58.9],
};
const FLAT: [number, number, number] = [0, 2, 0];
const BOTTOM = onLegs(44, 3, FLAT, -8, 18);

const start = pose(TOP, 'Top: standing tall, knees unlocked, bar against the thighs.');
const end = pose(BOTTOM, 'Bottom: hips pushed back, back flat, bar just below the knees, knees still slightly bent.');

// Rounded back: reaching the bar lower (mid-shin) by rounding the back instead of pushing the hips back.
const ROUND = onLegs(28, 3, [-22, 8, 22], 12, 18);
const roundWrong = pose(ROUND, 'Bottom: back rounded to reach the bar lower.');
const roundRight = pose(BOTTOM, 'Bottom: back flat, hips pushed back, bar just below the knees.');

// Bar drifting away: halfway down, the bar hangs a hand's width or more in front of the thighs.
const CLOSE = onLegs(62, 3, FLAT, -6, 16);
const AWAY = fromBar([legFront(CLOSE, 62) + 20, 62], 3, FLAT, -6, 16);
const awayWrong = pose(AWAY, 'Halfway down, bar hanging well in front of the legs.');
const awayRight = pose(CLOSE, 'Halfway down, bar sliding down close to the thighs.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'rounded-back-wrong': roundWrong,
  'rounded-back-right': roundRight,
  'bar-away-wrong': awayWrong,
  'bar-away-right': awayRight,
});
