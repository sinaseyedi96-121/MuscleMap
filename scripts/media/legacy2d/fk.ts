/**
 * LEGACY (v1, 2D). Kept as reference for the 3D rewrite; new figures use scripts/media/fk3d.ts.
 *
 * Pose authoring helpers for the media build: forward and inverse kinematics with the mannequin's
 * bone lengths, plus a compact JSON formatter.
 *
 * Coordinates follow CONTRIBUTING.md § Pose figures: centimetres, x right, y UP, floor at y = 0.
 * Side view: the figure faces +x and its right side (R joints) is nearest to you.
 *
 * Angle conventions used below:
 *   dn(a)  unit vector a degrees from straight DOWN, turning toward +x  (limbs: 0 = hanging, 90 = forward, 180 = overhead)
 *   up(a)  unit vector a degrees from straight UP, turning toward +x    (trunk: 0 = upright, 90 = lying face down, -90 = lying face up)
 */
import { POSE_JOINTS, type PoseJoint } from '../../../src/schema/constants';
import { BONE_LENGTH_2D as BONE_LENGTH, type Mark, type Pose, type Prop } from './schema2d';

export type V = [number, number];
export type Joints = Partial<Record<PoseJoint, V>>;

/** Bone lengths (cm) used for authoring; equal to BONE_LENGTH except the hand (7.5, as the renderer's default). */
export const LEN = {
  head: BONE_LENGTH['neck-head'].side,
  upperTrunk: BONE_LENGTH['neck-thorax'].side,
  midTrunk: BONE_LENGTH['thorax-lumbar'].side,
  lowerTrunk: BONE_LENGTH['lumbar-pelvis'].side,
  upperArm: BONE_LENGTH['shoulder-elbow'].side,
  forearm: BONE_LENGTH['elbow-wrist'].side,
  hand: 7.5,
  thigh: BONE_LENGTH['hip-knee'].side,
  shank: BONE_LENGTH['knee-ankle'].side,
  /** Standing foot: ankle [0, 7] to toe [19, 3]. */
  foot: 19.4,
} as const;

const DEG = Math.PI / 180;
export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1]];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1]];
export const mul = (a: V, s: number): V => [a[0] * s, a[1] * s];
export const length = (a: V): number => Math.hypot(a[0], a[1]);
export const dist = (a: V, b: V): number => length(sub(a, b));
export const mix = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const unit = (a: V): V => {
  const l = length(a);
  return l < 1e-9 ? [0, 0] : [a[0] / l, a[1] / l];
};
/** Rotates `v` by `deg` degrees counter-clockwise (y up). */
export const rot = (v: V, deg: number): V => {
  const c = Math.cos(deg * DEG);
  const s = Math.sin(deg * DEG);
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c];
};
export const dn = (deg: number): V => [Math.sin(deg * DEG), -Math.cos(deg * DEG)];
export const up = (deg: number): V => [Math.sin(deg * DEG), Math.cos(deg * DEG)];
/** Angle of a vector in the dn() convention. */
export const angDn = (v: V): number => Math.atan2(v[0], -v[1]) / DEG;
/** Angle of a vector in the up() convention. */
export const angUp = (v: V): number => Math.atan2(v[0], v[1]) / DEG;
/** Point `l` cm from `o` along `dir` (a unit vector). */
export const go = (o: V, l: number, dir: V): V => add(o, mul(dir, l));

/**
 * Two-bone inverse kinematics: the middle joint between `a` (root) and `c` (end) for bones `l1`, `l2`.
 * `side` = +1 puts the middle joint counter-clockwise from the a→c line, -1 clockwise.
 * (Leg hip→ankle pointing down: +1 bends the knee forward. Arm shoulder→wrist pointing down: -1 puts the elbow back.)
 * Throws when the end cannot be reached, so mistakes show up at build time.
 */
export function ik(a: V, c: V, l1: number, l2: number, side: 1 | -1): V {
  const d = dist(a, c);
  if (d > l1 + l2 + 0.05) throw new Error(`ik: target ${d.toFixed(1)} cm away, limb only reaches ${(l1 + l2).toFixed(1)}`);
  if (d < Math.abs(l1 - l2) - 0.05) throw new Error(`ik: target too close (${d.toFixed(1)} cm)`);
  const cosA = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  return go(a, l1, rot(unit(sub(c, a)), (side * Math.acos(cosA)) / DEG));
}

export interface Trunk {
  pelvis: V;
  lumbar: V;
  thorax: V;
  neck: V;
  head: V;
  /** Near shoulder (side view). */
  shoulder: V;
}

/** Spine of STANDING_SIDE: pelvis→lumbar, lumbar→thorax, thorax→neck leans and the head. */
export const UPRIGHT: [number, number, number] = [0, 3.4, -2.5];
export const HEAD_UPRIGHT = 3.2;

/**
 * Side-view trunk built up from the pelvis.
 * `lean`: degrees from vertical (+ = forward) of pelvis→lumbar, lumbar→thorax and thorax→neck.
 * `head`: neck→head angle from vertical. `sh`: shoulder offset from the neck in the upper-trunk frame,
 * [forward, toward the head]; STANDING_SIDE is [1, -5]. Shrug: less negative; protract: larger forward.
 */
export function trunk(pelvis: V, lean: [number, number, number], head: number, sh: V = [1, -5]): Trunk {
  const lumbar = go(pelvis, LEN.lowerTrunk, up(lean[0]));
  const thorax = go(lumbar, LEN.midTrunk, up(lean[1]));
  const neck = go(thorax, LEN.upperTrunk, up(lean[2]));
  const u = up(lean[2]);
  const f: V = [u[1], -u[0]];
  const shoulder = add(neck, add(mul(f, sh[0]), mul(u, sh[1])));
  return { pelvis, lumbar, thorax, neck, head: go(neck, LEN.head, up(head)), shoulder };
}

/** Same as trunk() but built down from the neck (for hanging figures). */
export function trunkFromNeck(neck: V, lean: [number, number, number], head: number, sh: V = [1, -5]): Trunk {
  const thorax = go(neck, -LEN.upperTrunk, up(lean[2]));
  const lumbar = go(thorax, -LEN.midTrunk, up(lean[1]));
  const pelvis = go(lumbar, -LEN.lowerTrunk, up(lean[0]));
  return trunk(pelvis, lean, head, sh);
}

/** Moves every point of a trunk by `d`. */
export const shiftTrunk = (t: Trunk, d: V): Trunk => ({
  pelvis: add(t.pelvis, d),
  lumbar: add(t.lumbar, d),
  thorax: add(t.thorax, d),
  neck: add(t.neck, d),
  head: add(t.head, d),
  shoulder: add(t.shoulder, d),
});

/** trunk() placed so that its near shoulder lands on `shoulder` (for hanging or supported lifters). */
export function trunkAt(shoulder: V, lean: [number, number, number], head: number, sh: V = [1, -5]): Trunk {
  const t = trunk([0, 0], lean, head, sh);
  return shiftTrunk(t, sub(shoulder, t.shoulder));
}

/** Arm by segment angles (dn convention): upper arm, forearm, hand (default: straight wrist). */
export function armAngles(shoulder: V, upper: number, fore: number, hand = fore, lu: number = LEN.upperArm, lf: number = LEN.forearm) {
  const elbow = go(shoulder, lu, dn(upper));
  const wrist = go(elbow, lf, dn(fore));
  return { elbow, wrist, hand: go(wrist, LEN.hand, dn(hand)) };
}

/** Leg by segment angles (dn convention): thigh, shank, foot (78 = flat foot under a vertical shank). */
export function legAngles(hip: V, thigh: number, shank: number, foot = 78, lt: number = LEN.thigh, ls: number = LEN.shank, lfoot: number = LEN.foot) {
  const knee = go(hip, lt, dn(thigh));
  const ankle = go(knee, ls, dn(shank));
  return { knee, ankle, toe: go(ankle, lfoot, dn(foot)) };
}

/** Flat foot on the floor (or on a raised surface at `floorY`): ankle at x, toe 19 cm ahead. */
export function flatFoot(x: number, floorY = 0): { ankle: V; toe: V } {
  return { ankle: [x, floorY + 7], toe: [x + 19, floorY + 3] };
}

/** Length a bone shows in the drawing plane when its far end sits `out` cm toward or away from the viewer. */
export const proj = (l: number, out: number): number => Math.sqrt(Math.max(0, l * l - out * out));

export interface Reach {
  /** Elbow this many cm toward/away from the viewer relative to the shoulder (default 0). */
  elbowOut?: number;
  /** Hand this many cm toward/away from the viewer relative to the shoulder (default = elbowOut). */
  handOut?: number;
  /** Direction from wrist to knuckles (default straight up). */
  handDir?: V;
  /** IK side for the elbow (default -1: elbow below / behind the shoulder→wrist line). */
  side?: 1 | -1;
}

/** Arm whose palm holds something centred at `grip` (wrist 3.75 cm before it along `handDir`). */
export function reach(shoulder: V, grip: V, o: Reach = {}): { elbow: V; wrist: V; hand: V } {
  const hd = o.handDir ?? [0, 1];
  const wrist = sub(grip, mul(hd, LEN.hand / 2));
  const eo = o.elbowOut ?? 0;
  const ho = o.handOut ?? eo;
  const elbow = ik(shoulder, wrist, proj(LEN.upperArm, eo), proj(LEN.forearm, ho - eo), o.side ?? -1);
  return { elbow, wrist, hand: add(wrist, mul(hd, LEN.hand)) };
}

/** Arm with the forearm vertical under `grip` (pressing at the bottom): elbow straight below the wrist. */
export function stacked(grip: V, handDir: V = [0, 1], foreLen: number = LEN.forearm): { elbow: V; wrist: V; hand: V } {
  const wrist = sub(grip, mul(handDir, LEN.hand / 2));
  return { elbow: [wrist[0], wrist[1] - foreLen], wrist, hand: add(wrist, mul(handDir, LEN.hand)) };
}

/** Flat bench seen from the side: pad from x0 to x1 with its top at `top`, two legs. */
export function benchSide(x0: number, x1: number, top = 44, legs: [number, number] = [x0 + 12, x1 - 12]): Prop[] {
  const y = top - 4;
  return [
    { type: 'frame', from: [legs[0], y], to: [legs[0], 0], width: 3 },
    { type: 'frame', from: [legs[1], y], to: [legs[1], 0], width: 3 },
    { type: 'pad', from: [x0, y], to: [x1, y], thickness: 8 },
  ];
}

// ------------------------------------------------------------------ 3D helpers
/**
 * 3D points for arms and legs that leave the drawing plane: [x, y, z] with x = the FRONT view's x
 * (figure's right side negative), y up, z = forward (the figure's front). Front view draws (x, y);
 * side view draws (z, y).
 */
export type V3 = [number, number, number];
export const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul3 = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot3 = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len3 = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const unit3 = (a: V3): V3 => mul3(a, 1 / (len3(a) || 1));
export const frontOf = (p: V3): V => [p[0], p[1]];
export const sideOf = (p: V3): V => [p[2], p[1]];
/** Mirror a right-side 3D point to the left side. */
export const mirror3 = (p: V3): V3 => [-p[0], p[1], p[2]];

/** 3D two-bone IK: the middle joint between `a` and `c`, bending toward `pole`. Throws when out of reach. */
export function ik3(a: V3, c: V3, l1: number, l2: number, pole: V3): V3 {
  const d = sub3(c, a);
  const dl = len3(d);
  if (dl > l1 + l2 + 0.05) throw new Error(`ik3: target ${dl.toFixed(1)} cm away, limb only reaches ${(l1 + l2).toFixed(1)}`);
  const u = mul3(d, 1 / dl);
  const x = (l1 * l1 - l2 * l2 + dl * dl) / (2 * dl);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const p = unit3(sub3(pole, mul3(u, dot3(pole, u))));
  return add3(a, add3(mul3(u, x), mul3(p, h)));
}

/** Arm in 3D from the shoulder to a wrist target: elbow bends toward `pole`; hand continues the forearm unless `handDir` is given. */
export function arm3(shoulder: V3, wrist: V3, pole: V3, handDir?: V3): { elbow: V3; wrist: V3; hand: V3 } {
  const elbow = ik3(shoulder, wrist, LEN.upperArm, LEN.forearm, pole);
  const hd = handDir ? unit3(handDir) : unit3(sub3(wrist, elbow));
  return { elbow, wrist, hand: add3(wrist, mul3(hd, LEN.hand)) };
}

// ------------------------------------------------------------------ assembling poses

type SideRight = Record<'head' | 'neck' | 'thorax' | 'lumbar' | 'pelvis' | 'shoulderR' | 'elbowR' | 'wristR' | 'hipR' | 'kneeR' | 'ankleR' | 'toeR', V> &
  Partial<Record<'handR', V>>;
type SideLeft = Record<'shoulderL' | 'elbowL' | 'wristL' | 'hipL' | 'kneeL' | 'ankleL' | 'toeL', V> & Partial<Record<'handL', V>>;

export interface Extras {
  props?: Prop[];
  marks?: Mark[];
  note?: string;
  floor?: boolean;
}

/** Side-view pose. Left joints are optional; give all of them or none (then they copy the right side). */
export function side(j: SideRight & Partial<SideLeft>, x: Extras = {}): Pose {
  return build('side', j, x);
}

/** Front-view pose: every joint is required. */
export function front(j: Record<Exclude<PoseJoint, 'handR' | 'handL'>, V> & Partial<Record<'handR' | 'handL', V>>, x: Extras = {}): Pose {
  return build('front', j, x);
}

function build(view: 'side' | 'front', j: Joints, x: Extras): Pose {
  const joints: Joints = {};
  for (const name of POSE_JOINTS) {
    const p = j[name];
    if (p) joints[name] = [round(p[0]), round(p[1])];
  }
  const pose: Pose = { view, joints };
  if (x.floor === false) pose.floor = false;
  if (x.note) pose.note = x.note;
  if (x.props?.length) pose.props = x.props;
  if (x.marks?.length) pose.marks = x.marks;
  return pose;
}

const round = (n: number): number => {
  const r = Math.round(n * 10) / 10;
  return Object.is(r, -0) ? 0 : r;
};

/** Mirror a front-view right-side point to the left side (x → -x). */
export const mirror = (p: V): V => [-p[0], p[1]];

/** Shift every joint of a joint map. */
export function shift<T extends Joints>(j: T, d: V): T {
  const out = {} as T;
  for (const [k, v] of Object.entries(j) as [keyof T, V][]) out[k] = add(v, d) as T[keyof T];
  return out;
}

// ------------------------------------------------------------------ JSON output

const ROWS: PoseJoint[][] = [
  ['head', 'neck', 'thorax', 'lumbar', 'pelvis'],
  ['shoulderR', 'elbowR', 'wristR', 'handR'],
  ['hipR', 'kneeR', 'ankleR', 'toeR'],
  ['shoulderL', 'elbowL', 'wristL', 'handL'],
  ['hipL', 'kneeL', 'ankleL', 'toeL'],
];

/** Compact one-line JSON with spaces, like the reference files: { "type": "pad", "from": [0, 1] }. */
export function inline(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(inline).join(', ')}]`;
  if (v && typeof v === 'object') {
    const parts = Object.entries(v as Record<string, unknown>)
      .filter(([, val]) => val !== undefined)
      .map(([k, val]) => `${JSON.stringify(k)}: ${inline(val)}`);
    return `{ ${parts.join(', ')} }`;
  }
  return JSON.stringify(v);
}

/** Formats a pose the way the hand-written reference files look. */
export function formatPose(p: Pose): string {
  const lines: string[] = ['{', `  "view": ${JSON.stringify(p.view)},`];
  if (p.facing) lines.push(`  "facing": ${JSON.stringify(p.facing)},`);
  if (p.floor !== undefined) lines.push(`  "floor": ${JSON.stringify(p.floor)},`);
  if (p.note) lines.push(`  "note": ${JSON.stringify(p.note)},`);
  const rows = ROWS.map((row) =>
    row
      .filter((k) => p.joints[k])
      .map((k) => `${JSON.stringify(k)}: ${inline(p.joints[k])}`)
      .join(', '),
  ).filter(Boolean);
  const tail: string[] = [];
  if (p.props?.length) tail.push(`  "props": [\n${p.props.map((x) => `    ${inline(x)}`).join(',\n')}\n  ]`);
  if (p.marks?.length) tail.push(`  "marks": [\n${p.marks.map((x) => `    ${inline(x)}`).join(',\n')}\n  ]`);
  lines.push(`  "joints": {\n${rows.map((r) => `    ${r}`).join(',\n')}\n  }${tail.length ? ',' : ''}`);
  if (tail.length) lines.push(tail.join(',\n'));
  lines.push('}');
  return lines.join('\n') + '\n';
}
