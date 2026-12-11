import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add, arm3, front, ik, ik3, mirror, mul, side, sideOf, sub, trunk, trunkFromNeck, unit, type Trunk, type V, type V3 } from '../fk';

/*
 * 45° leg press, side view facing right: the lifter reclines on the backrest (35° above horizontal), hips in
 * the seat, hands on the handles beside the hips, feet flat on the footplate. The footplate slides along a
 * rail at 45°; the ankle travels on the line RAIL0 + s·D and each pose solves s from the knee bend.
 * No floor is drawn (the machine frame is left out apart from the pads).
 * The front view is "seen from the platform": the 3D figure (x = lateral, figure's right negative,
 * y up, z = side x) projected along the rail direction.
 */
const DEG = Math.PI / 180;
const S = Math.SQRT1_2;
const D: V = [S, S]; // rail direction (platform travel, away from the lifter)
const P: V = [-S, S]; // along the footplate, toward the toes
const RAIL0: V = [20, 45];
const HIP: V = [0, 45];
const HANDLE: V = [6, 38];
const LEAN: [number, number, number] = [-55, -51, -57];
const BASE = trunk(HIP, LEAN, -40, [0, -5]);

const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1];

/** Ankle on the rail line for a given knee bend (degrees; negative = knee bent backward). */
function ankleAt(hip: V, bend: number): V {
  const dist = Math.sqrt(44 * 44 + 43 * 43 - 2 * 44 * 43 * Math.cos((180 - bend) * DEG));
  const w = sub(RAIL0, hip);
  const b = dot(w, D);
  const s = -b + Math.sqrt(b * b - (dot(w, w) - dist * dist));
  return add(RAIL0, mul(D, s));
}
/** Toe from the ankle with the sole flat on the footplate. */
const toeOf = (ankle: V): V => add(ankle, add(mul(P, 19), mul(D, 4)));

interface Legs {
  hip: V;
  knee: V;
  ankle: V;
  toe: V;
}
function legs(hip: V, bend: number): Legs {
  const ankle = ankleAt(hip, bend);
  return { hip, knee: ik(hip, ankle, 44, 43, bend < 0 ? -1 : 1), ankle, toe: toeOf(ankle) };
}

/** Near arm in 3D: shoulder to the handle beside the hip, elbow out and slightly back. */
function arm(t: Trunk, x = -18.8) {
  const s: V3 = [x, t.shoulder[1], t.shoulder[0]];
  const a = arm3(s, [-31, HANDLE[1] + 2, HANDLE[0] - 6], [-1, 0, -0.4]);
  return { s, ...a };
}

// Machine (fixed): backrest along the back and seat under the hips; the footplate follows the feet.
const back = unit(sub(BASE.neck, BASE.pelvis));
const behind: V = [-back[1], back[0]];
const MACHINE: Prop[] = [
  { type: 'pad', from: add(add(HIP, mul(back, -6)), mul(behind, -17)), to: add(add(BASE.neck, mul(back, 24)), mul(behind, -15)), thickness: 7 },
  { type: 'pad', from: [-22, 27], to: [20, 33], thickness: 7 },
];
const FOOTPLATE: Prop = {
  type: 'pad',
  from: { joint: 'ankleR', dx: 10.3 * S + 14 * S, dy: 10.3 * S - 14 * S },
  to: { joint: 'ankleR', dx: 10.3 * S - 30 * S, dy: 10.3 * S + 30 * S },
  thickness: 5,
  layer: 'front',
};
const GRIP: Prop = { type: 'bar', at: HANDLE, layer: 'front' };

function sidePose(l: Legs, t: Trunk, note: string, marks: Mark[] = []): Pose {
  const a = arm(t);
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
      hipR: l.hip,
      kneeR: l.knee,
      ankleR: l.ankle,
      toeR: l.toe,
    },
    { note, floor: false, props: [...MACHINE, FOOTPLATE, GRIP], marks },
  );
}

const TOP = legs(HIP, 12);
const BOTTOM = legs(HIP, 92);
const start = sidePose(TOP, BASE, 'Top: legs almost straight, back and hips flat on the pad, hands on the handles.');
const end = sidePose(BOTTOM, BASE, 'Bottom: knees bent about 90°, hips and lower back still on the pad.');

// Hips curling: lowered too far, knees near the chest; pelvis rolls up off the seat, lower back rounds.
const CURL_T = trunkFromNeck(BASE.neck, [-14, -38, -57], -40, [0, -5]);
const CURL = legs(CURL_T.pelvis, 128);
const curlWrong = sidePose(CURL, CURL_T, 'Bottom: knees near the chest, hips rolled up off the pad, lower back rounded.');
const curlRight = sidePose(BOTTOM, BASE, 'Bottom: lowered only as far as the hips and lower back stay on the pad.');

// Locking the knees: knee snapped straight and bent slightly backward vs soft knee. Dashed hip–ankle line.
const LINE: Mark[] = [{ type: 'line', from: 'hipR', to: 'ankleR', dashed: true }];
const lockWrong = sidePose(legs(HIP, -9), BASE, 'Top: knees snapped fully straight, bent slightly backward.', LINE);
const lockRight = sidePose(legs(HIP, 15), BASE, 'Top: legs almost straight, knees soft.', LINE);

// ---- seen from the platform: knees caving toward each other vs in line with the toes.
const proj = (p: V3): V => [p[0], (p[1] - p[2]) * S];
const to3 = (x: number, p: V): V3 => [x, p[1], p[0]];
function platformView(kneeLat: number, note: string, marks: Mark[]): Pose {
  const l = BOTTOM;
  const t = BASE;
  const hip3 = to3(-9, l.hip);
  const ankle3 = to3(-17, l.ankle);
  const kd = unit(sub(l.knee, mul(add(l.hip, l.ankle), 0.5)));
  const knee3 = ik3(hip3, ankle3, 44, 43, [kneeLat, kd[1], kd[0]]);
  const a = arm(t);
  const R = {
    shoulderR: proj(a.s),
    elbowR: proj(a.elbow),
    wristR: proj(a.wrist),
    handR: proj(a.hand),
    hipR: proj(hip3),
    kneeR: proj(knee3),
    ankleR: proj(ankle3),
    // Front-view feet are short stubs (mannequin foot 10 cm): keep the direction, cap the length.
    toeR: add(proj(ankle3), mul(unit(sub(proj(to3(-21, l.toe)), proj(ankle3))), 10)),
  };
  const mid = (p: V): V => proj(to3(0, p));
  const padFrom = mid(add(t.pelvis, mul(back, -6)));
  const padTo = mid(add(t.neck, mul(back, 24)));
  return front(
    {
      head: mid(t.head),
      neck: mid(t.neck),
      thorax: mid(t.thorax),
      lumbar: mid(t.lumbar),
      pelvis: mid(t.pelvis),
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
      floor: false,
      props: [
        { type: 'pad', from: padFrom, to: padTo, thickness: 46 },
        { type: 'bar', at: { joint: 'handR' }, layer: 'front' },
        { type: 'bar', at: { joint: 'handL' }, layer: 'front' },
      ],
      marks: [...marks, { type: 'label', at: [0, mid(t.head)[1] + 20], text: 'Seen from the platform' }],
    },
  );
}
const caveWrong = platformView(0.24, 'Seen from the platform side, knees collapsing toward each other.', [
  { type: 'arrow', from: { joint: 'kneeR', dx: -22 }, to: { joint: 'kneeR', dx: -7 } },
  { type: 'arrow', from: { joint: 'kneeL', dx: 22 }, to: { joint: 'kneeL', dx: 7 } },
]);
const caveRight = platformView(-0.3, 'Seen from the platform side, knees in line with the toes.', []);

export default (): Record<string, Pose> => ({
  start,
  end,
  'hips-curling-wrong': curlWrong,
  'hips-curling-right': curlRight,
  'locking-knees-wrong': lockWrong,
  'locking-knees-right': lockRight,
  'knees-caving-wrong': caveWrong,
  'knees-caving-right': caveRight,
});
