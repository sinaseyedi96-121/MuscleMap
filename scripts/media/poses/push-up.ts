import type { Pose } from '../../../src/schema/pose';
import { add, front, go, ik, mirror, proj, side, trunk, type Trunk, type V } from '../fk';

/*
 * Push-up seen from the side: body prone, head toward +x, on the toes, hands flat on the floor
 * (fingers forward) slightly wider than the shoulders. The body pivots around the feet.
 */
const WRIST: V = [0, 4.5];
const HAND: V = [7.3, 3];
const ANKLE_Y = 13;
const SH: V = [1.5, -5];
/** Toe tips on the floor, ahead of the ankle (toes bent). */
const toeOf = (ankle: V): V => [ankle[0] + 6, 3];

/** Straight body rising at `deg` from the floor with the ankle at `ankle`. */
function plank(ankle: V, deg: number, head = 90 - deg): { t: Trunk; knee: V } {
  const lean = 90 - deg;
  const dir: V = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  const knee = go(ankle, 43, dir);
  const t = trunk(go(knee, 44, dir), [lean, lean, lean], head, SH);
  return { t, knee };
}

function pose(t: Trunk, knee: V, ankle: V, arm: { elbow: V; wrist: V; hand: V }, note: string, extra: { head?: V } = {}): Pose {
  return side(
    {
      head: extra.head ?? t.head,
      neck: t.neck,
      thorax: t.thorax,
      lumbar: t.lumbar,
      pelvis: t.pelvis,
      shoulderR: t.shoulder,
      elbowR: arm.elbow,
      wristR: arm.wrist,
      handR: arm.hand,
      hipR: t.pelvis,
      kneeR: knee,
      ankleR: ankle,
      toeR: toeOf(ankle),
    },
    { note },
  );
}

/** Solve the body angle that puts the shoulder at height `y`, for a body whose ankle is at height ANKLE_Y. */
function angleForShoulder(y: number): number {
  let lo = 0;
  let hi = 45;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (plank([0, ANKLE_Y], m).t.shoulder[1] < y) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

// Top: arm nearly straight, shoulder 3 cm ahead of the wrist. Hands ~8 cm outside the shoulders.
const TOP_SHOULDER: V = [3, WRIST[1] + Math.sqrt(58.3 ** 2 - 9)];
const topDeg = angleForShoulder(TOP_SHOULDER[1]);
const topProbe = plank([0, ANKLE_Y], topDeg);
const ANKLE: V = [TOP_SHOULDER[0] - topProbe.t.shoulder[0], ANKLE_Y];
const TOP = plank(ANKLE, topDeg);
/** Arm from the shoulder to the planted hand; elbow and hand sit `elbowOut` / `handOut` cm out to the side. */
const armTo = (shoulder: V, elbowOut: number, handOut: number) => ({
  elbow: ik(shoulder, WRIST, proj(33, elbowOut), proj(26, handOut - elbowOut), -1),
  wrist: WRIST,
  hand: HAND,
});
const topArm = armTo(TOP.t.shoulder, 4, 8);
const start = pose(TOP.t, TOP.knee, ANKLE, topArm, 'Top: arms straight, body in one line from head to heels.');

// Bottom: chest a few cm above the floor, elbows about 45° from the torso (upper arm partly out to the side).
const BOT_DEG = 3.9;
const BOT = plank(ANKLE, BOT_DEG);
const end = pose(BOT.t, BOT.knee, ANKLE, armTo(BOT.t.shoulder, 23, 20), 'Bottom: chest just above the floor, elbows about 45° from the torso.');

// Mid keyframe (halfway down, hands still planted): without it the interpolation slides the hands ~9 cm.
const MID = plank(ANKLE, (topDeg + BOT_DEG) / 2);
const mid = pose(MID.t, MID.knee, ANKLE, armTo(MID.t.shoulder, 14, 14), 'Halfway down, hands planted.');

// Sagging hips: legs straight from the planted feet, hips about 14 cm below the shoulder-heel line,
// lower back arched, chest rising steeply to the shoulders; arms still (almost) straight.
const sag = (() => {
  const pelvis: V = [-39.8, 32];
  const t = trunk(pelvis, [65, 42, 50], 50, SH);
  const legDir: V = (() => {
    const d: V = [pelvis[0] - ANKLE[0], pelvis[1] - ANKLE[1]];
    const l = Math.hypot(d[0], d[1]);
    return [d[0] / l, d[1] / l];
  })();
  return pose(t, go(ANKLE, 43, legDir), ANKLE, armTo(t.shoulder, 4, 8), 'Top: hips sagging well below the line from shoulders to heels, lower back arched.');
})();

// Head dropped: same body as the top, neck bent so the head hangs toward the floor.
const headDrop = pose(TOP.t, TOP.knee, ANKLE, topArm, 'Top: head hanging toward the floor, neck bent, chin toward the chest.', {
  head: go(TOP.t.neck, 18, [Math.sin((133 * Math.PI) / 180), Math.cos((133 * Math.PI) / 180)]),
});

// ---- seen from above (front view, no floor), bottom position: elbow flare.
const BODY = {
  head: [0, 166] as V,
  neck: [0, 148] as V,
  thorax: [0, 125] as V,
  lumbar: [0, 108] as V,
  pelvis: [0, 93] as V,
  hipR: [-9, 93] as V,
  kneeR: [-10, 50] as V,
  ankleR: [-10, 8] as V,
  toeR: [-11, 11] as V,
};
const SHOULDER: V = [-19, 144];
function fromAbove(armAngle: number, label: string, note: string): Pose {
  const a = (armAngle * Math.PI) / 180;
  const elbow: V = [SHOULDER[0] - 32 * Math.sin(a), SHOULDER[1] - 32 * Math.cos(a)];
  const wrist: V = add(elbow, [1, 2]);
  const hand: V = add(wrist, [0, 7.5]);
  return front(
    {
      ...BODY,
      shoulderR: SHOULDER,
      elbowR: elbow,
      wristR: wrist,
      handR: hand,
      shoulderL: mirror(SHOULDER),
      elbowL: mirror(elbow),
      wristL: mirror(wrist),
      handL: mirror(hand),
      hipL: mirror(BODY.hipR),
      kneeL: mirror(BODY.kneeR),
      ankleL: mirror(BODY.ankleR),
      toeL: mirror(BODY.toeR),
    },
    {
      floor: false,
      note,
      marks: [
        { type: 'angle', at: 'shoulderL', a: 'elbowL', b: { joint: 'shoulderL', dy: -30 }, label },
        { type: 'label', at: [0, 188], text: 'Seen from above' },
      ],
    },
  );
}
const flaredWrong = fromAbove(90, '90°', 'Seen from above, bottom: upper arms straight out to the sides, a T shape.');
const flaredRight = fromAbove(45, '45°', 'Seen from above, bottom: upper arms about 45° from the torso, an arrow shape.');

export default (): Record<string, Pose> => ({
  start,
  mid,
  end,
  'sagging-hips-wrong': sag,
  'sagging-hips-right': start,
  'elbows-flared-wrong': flaredWrong,
  'elbows-flared-right': flaredRight,
  'head-dropping-wrong': headDrop,
  'head-dropping-right': start,
});

