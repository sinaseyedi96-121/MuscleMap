import type { Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, madd3, mul3, type Figure, type V3 } from '../fk3d';

/*
 * Reverse crunch, lying face up, head toward −z. Start: hips and knees bent about 90°, back flat, arms on the floor
 * beside the body, palms down. End: pelvis rolled up toward the ribs, tailbone and lower back off the floor, knees
 * over the chest; shoulders and head stay down. The incline version lies on a 30° bench, head at the high end, hands
 * holding the bench beside the head.
 */
const sides = ['R', 'L'] as const;
const sg = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);
/** Spine segment angles (lower / mid / upper) as fk3d flexion (the kit adds a standing curve). */
const seg = (a: number, b: number, c: number): [number, number, number] => [a, b - 3.4, c + 5.9];

const NECK_Z = -53;
interface Opt {
  /** Pelvis roll toward the ribs (degrees); negative = tipped forward (lower back arched). */
  curl: number;
  spine?: [number, number, number];
  hip: number;
  knee: number;
  /** Bench angle (0 = floor). */
  incline?: number;
}
function lifter(o: Opt): Figure {
  const inc = o.incline ?? 0;
  const f = figure({ pelvis: [0, 11, 0], pitch: -90 + inc - o.curl })
    .spine({ flex: o.spine ?? seg(o.curl * 0.4, o.curl * 0.42, o.curl * 0.18) })
    .head({ flex: -6 })
    .shoulder('both', { protract: 2 })
    .leg('both', { flex: o.hip, knee: o.knee, ankle: 12, abd: 3, toeOut: 0 });
  if (inc) {
    // Upper back on the pad: the neck stays 11 cm above the pad surface.
    f.at('neck', madd3(madd3(PIVOT, ALONG, 53), NORMAL, 11));
    const c = f.frame('chest');
    for (const s of sides) {
      // Hands hold the edges of the bench beside the head, elbows bent and pointing up and out.
      const w = add3(madd3(madd3(madd3(PIVOT, ALONG, 72), NORMAL, 0), c.x, sg(s) * 18), [0, 0, 0] as V3);
      f.armTo(s, w, { pole: add3(mul3(c.x, sg(s) * 0.8), mul3(NORMAL, 1)), hand: add3(mul3(NORMAL, -0.8), mul3(ALONG, 0.5)) });
      f.palm(s, mul3(c.x, -sg(s)));
    }
  } else {
    f.at('neck', [0, 11, NECK_Z]);
    for (const s of sides) {
      f.armTo(s, [sg(s) * 31, 3.5, NECK_Z + 60], { pole: [sg(s), 0.25, 0], hand: [0, -0.08, 1] });
      f.palm(s, 'down');
    }
  }
  return f;
}

const INC = 30;
const RAD = (INC * Math.PI) / 180;
const ALONG: V3 = [0, Math.sin(RAD), -Math.cos(RAD)]; // up the bench, toward the head
const NORMAL: V3 = [0, Math.cos(RAD), Math.sin(RAD)];
const PIVOT: V3 = [0, 34, 20]; // pad surface under the pelvis
const at = (along: number, normal: number): V3 => madd3(madd3(PIVOT, ALONG, along), NORMAL, normal);
const BENCH: Prop[] = [
  { type: 'pad', from: at(-16, -4), to: at(88, -4), thickness: 8, width: 30 },
  { type: 'frame', from: at(-6, -8), to: [0, 0, at(-6, -8)[2]], width: 4 },
  { type: 'frame', from: at(66, -8), to: [0, 0, at(66, -8)[2]], width: 4 },
  { type: 'frame', from: [0, 1, 34], to: [0, 1, -50], width: 4 },
];
const pose = (f: Figure, note: string, props?: Prop[]): Pose => f.pose('side', { note, props });

const startF = lifter({ curl: 0, hip: 90, knee: 90 });
const endF = lifter({ curl: 50, hip: 100, knee: 100 });
const start = pose(startF, 'Start: lying on the back, hips and knees bent about 90°, arms on the floor.');
const end = pose(endF, 'Top: pelvis rolled up toward the ribs, tailbone off the floor, knees over the chest, shoulders down.');

// Legs dropped far away from the body, lower back arched off the floor.
const dropWrong = pose(lifter({ curl: -26, spine: seg(-4, -44, 22), hip: 52, knee: 36 }), 'Legs dropped low and far from the body, lower back arched off the floor.');
const dropRight = pose(startF, 'Legs stop with the knees over the hips, lower back on the floor.');

const kneesWrong = pose(lifter({ curl: 0, hip: 128, knee: 125 }), 'Only the knees come in; pelvis and lower back stay flat on the floor.');
const kneesRight = pose(endF, 'The pelvis rolls up and the tailbone leaves the floor.');

const varIncStart = pose(lifter({ curl: 0, hip: 90, knee: 90, incline: INC }), 'Incline, start: on a 30° bench with the head at the high end, hands holding the bench, knees over the hips.', BENCH);
const varIncEnd = pose(lifter({ curl: 50, hip: 100, knee: 100, incline: INC }), 'Incline, top: pelvis rolled up off the pad toward the ribs, shoulders still on the pad.', BENCH);

export default (): Record<string, Pose> => ({
  start,
  end,
  'dropping-the-legs-wrong': dropWrong,
  'dropping-the-legs-right': dropRight,
  'only-moving-the-knees-wrong': kneesWrong,
  'only-moving-the-knees-right': kneesRight,
  'var-incline-start': varIncStart,
  'var-incline-end': varIncEnd,
});
