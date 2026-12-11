import type { Pose } from '../../../src/schema/pose';
import { dist, go, ik, side, trunk, type Trunk, type V } from '../fk';

/*
 * Forearm plank, side view: body prone, head toward +x. Forearms flat on the floor pointing forward, elbows
 * under the shoulders; toes tucked with the toe tips planted (the same ankle and toes in every pose).
 * Animation (a hold): start on forearms and knees with the toes tucked, end in the full plank on the toes.
 * The elbow stays put; in the kneeling start the upper arm leans a few degrees back to keep it there.
 */
const ANKLE: V = [0, 13];
const TOE: V = [6, 3];
const SH: V = [1.5, -5];
const DEG = Math.PI / 180;
const ELBOW_Y = 5;

/** Straight body from `base` (ankle or knee) rising at `deg`; `legs` = segments below the hip along the line. */
function line(base: V, deg: number, legs: number[], head?: number): { t: Trunk; joints: V[] } {
  const dir: V = [Math.cos(deg * DEG), Math.sin(deg * DEG)];
  const joints: V[] = [base];
  for (const l of legs) joints.push(go(joints[joints.length - 1], l, dir));
  const lean = 90 - deg;
  return { t: trunk(joints[joints.length - 1], [lean, lean, lean], head ?? lean, SH), joints };
}

// Full plank: shoulders 33 cm above the floor-level elbow (upper arm vertical).
let lo = 0;
let hi = 30;
for (let i = 0; i < 40; i++) {
  const m = (lo + hi) / 2;
  if (line(ANKLE, m, [43, 44]).t.shoulder[1] < ELBOW_Y + 33) lo = m;
  else hi = m;
}
const FULL = line(ANKLE, (lo + hi) / 2, [43, 44]);
const ELBOW: V = [FULL.t.shoulder[0], ELBOW_Y];
const WRIST: V = [ELBOW[0] + 26, 4.5];
const HAND: V = [WRIST[0] + 8, 3.5];

// Kneeling start: knee on the floor, shin rising to the tucked toes; body line from the knee, angle solved so
// the shoulder is exactly an upper arm (33 cm) from the planted elbow.
const KNEE0: V = [ANKLE[0] + Math.sqrt(43 * 43 - 7 * 7), 6];
lo = 0;
hi = 40;
for (let i = 0; i < 40; i++) {
  const m = (lo + hi) / 2;
  if (dist(line(KNEE0, m, [44]).t.shoulder, ELBOW) < 33) lo = m;
  else hi = m;
}
const KNEEL = line(KNEE0, (lo + hi) / 2, [44]);

function pose(t: Trunk, knee: V, note: string): Pose {
  return side(
    {
      head: t.head,
      neck: t.neck,
      thorax: t.thorax,
      lumbar: t.lumbar,
      pelvis: t.pelvis,
      shoulderR: t.shoulder,
      elbowR: ELBOW,
      wristR: WRIST,
      handR: HAND,
      hipR: t.pelvis,
      kneeR: knee,
      ankleR: ANKLE,
      toeR: TOE,
    },
    { note },
  );
}

const start = pose(KNEEL.t, KNEE0, 'Start: on forearms and knees, elbows under the shoulders, body straight from knees to head.');
const end = pose(FULL.t, FULL.joints[1], 'Full plank: on forearms and toes, straight line from head to heels.');

// Sagging hips: legs still straight, hips dropped 12 cm on their arc around the ankle, lower back arched
// (lower trunk segment steeper, upper one flatter); the shoulders settle about 4 cm back over the elbows.
const FULL_LEAN = 90 - Math.asin((FULL.t.neck[1] - FULL.t.pelvis[1]) / dist(FULL.t.neck, FULL.t.pelvis)) / DEG;
const SAG_Y = FULL.t.pelvis[1] - 12;
const SAG_HIP: V = [ANKLE[0] + Math.sqrt(86.5 * 86.5 - (SAG_Y - ANKLE[1]) ** 2), SAG_Y];
const SAG_SHOULDER: V = [ELBOW[0] - 4, ELBOW[1] + 32.3];
let SAG: Trunk = FULL.t;
let bestErr = Infinity;
for (let m = FULL_LEAN - 30; m <= FULL_LEAN + 10; m += 0.25) {
  for (let k = 0; k <= 40; k += 0.5) {
    const t = trunk(SAG_HIP, [m - k, m, m + 0.5 * k], m + 0.5 * k, SH);
    const e = dist(t.shoulder, SAG_SHOULDER);
    if (e < bestErr) {
      bestErr = e;
      SAG = t;
    }
  }
}
const sagKnee = ik(SAG.pelvis, ANKLE, 44, 43, 1);
const sagWrong = pose(SAG, sagKnee, 'Forearm plank with the hips dropped below the line, lower back arched.');
const sagRight = pose(FULL.t, FULL.joints[1], 'Straight line from head to heels, abs and glutes tight.');

// Head dropping: head hanging toward the floor.
const DROP = trunk(FULL.t.pelvis, [FULL_LEAN, FULL_LEAN, FULL_LEAN], 152, SH);
const dropWrong = pose(DROP, FULL.joints[1], 'Head hanging toward the floor.');
const dropRight = pose(FULL.t, FULL.joints[1], 'Head in line with the spine, eyes on the floor.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'sagging-hips-wrong': sagWrong,
  'sagging-hips-right': sagRight,
  'head-dropping-wrong': dropWrong,
  'head-dropping-right': dropRight,
});
