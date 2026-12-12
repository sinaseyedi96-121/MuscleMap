/**
 * 3D pose authoring kit: forward kinematics with plain anatomical angles, two-bone IK, whole-body orientation.
 * Bone lengths are exact by construction (src/lib/pose/skeleton.ts BONE_LENGTH).
 *
 * World: centimetres, x = the figure's LEFT, y = up (floor y = 0), z = forward (standing default orientation).
 *
 *   const f = figure({ pelvis: [0, 93, 0] })           // whole body: yaw / pitch / roll (lying, side-lying)
 *     .spine({ flex: 10 })                             // trunk flexion (+ forward), side bend (+ toward the left), twist (+ to the left)
 *     .head({ flex: -5 })
 *     .arm('both', { elev: 80, plane: 30, elbow: 10 }) // elevation 0 = hanging, 90 = horizontal, 180 = overhead;
 *                                                      // plane 0 = straight out to the side, 90 = straight forward, < 0 = behind
 *     .leg('both', { flex: 0, abd: 5, knee: 5 });       // hip flexion / abduction / rotation, knee flexion, ankle (+ = toes down)
 *   f.armTo('R', [x, y, z], { pole: [0, -1, -1] });    // two-bone IK: wrist on a fixed point (bar, handle), elbow toward `pole`
 *   f.legTo('L', [10, 7, 0], { foot: 'flat' });        // ankle on a fixed point, foot flat on the floor
 *   f.at('ankleR', [-12, 7, 0]);                       // move the whole figure so a joint lands on a point
 *   const p = f.pose('side', { props, marks, note }); // a Pose for data/poses (write it with build-poses.ts)
 *
 * Angles are degrees. Arm angles are measured in the upper-trunk frame, leg angles in the pelvis frame, so a hinge
 * (figure pitched forward 45°) with vertical thighs is leg flex 45. Read joints with f.joints() or f.j('wristR'),
 * and body axes (for props) with f.frame('pelvis' | 'chest' | 'head').
 */
import { POSE_JOINTS, type PoseJoint } from '../../src/schema/constants';
import type { Mark, Pose, PoseView, Prop } from '../../src/schema/pose';
import { BONE_LENGTH } from '../../src/lib/pose/skeleton';
import { add3, cross3, dist3, dot3, len3, madd3, mid3, mul3, norm3, reject3, rotate3, sub3, type V3 } from '../../src/lib/pose/vec3';

export type { V3 };
export { add3, cross3, dist3, dot3, len3, madd3, mul3, norm3, reject3, rotate3, sub3 };

const DEG = Math.PI / 180;
type Side = 'R' | 'L';
type Sides = Side | 'both';
/** See Figure.palm. */
export type PalmDir = V3 | 'supinated' | 'pronated' | 'neutral' | 'up' | 'down' | 'forward' | 'back' | 'in' | 'out';

/** Orthonormal frame: x = the body's left, y = its up (head-ward), z = its front. */
export interface Frame {
  o: V3;
  x: V3;
  y: V3;
  z: V3;
}
/** Vector given in frame coordinates → world. */
const inF = (f: Frame, v: V3): V3 => add3(add3(mul3(f.x, v[0]), mul3(f.y, v[1])), mul3(f.z, v[2]));
/** Rotates a frame's axes about one of its own axes (right-hand rule, degrees). */
function turn(f: Frame, axis: 'x' | 'y' | 'z', deg: number): Frame {
  if (!deg) return f;
  const k = f[axis];
  const a = deg * DEG;
  return { o: f.o, x: rotate3(f.x, k, a), y: rotate3(f.y, k, a), z: rotate3(f.z, k, a) };
}

export const L = {
  lumbar: BONE_LENGTH['pelvis-lumbar'],
  thorax: BONE_LENGTH['lumbar-thorax'],
  neck: BONE_LENGTH['thorax-neck'],
  head: BONE_LENGTH['neck-head'],
  clavicle: BONE_LENGTH['neck-shoulder'],
  upperArm: BONE_LENGTH['shoulder-elbow'],
  forearm: BONE_LENGTH['elbow-wrist'],
  hand: BONE_LENGTH['wrist-hand'],
  pelvisHip: BONE_LENGTH['pelvis-hip'],
  thigh: BONE_LENGTH['hip-knee'],
  shank: BONE_LENGTH['knee-ankle'],
  foot: BONE_LENGTH['ankle-toe'],
} as const;

/** Rest shape of the spine (degrees, each relative to the segment below): a natural standing curve. */
const SPINE_REST: [number, number, number] = [0, 3.4, -5.9];
const HEAD_REST = 5.7;
/** Shoulder joint relative to the neck in the upper-trunk frame (right side; the left mirrors x). */
const SHOULDER_REST: V3 = [-18.8, -5, 1];
/** Foot: degrees from the shank toward the front of the shank in neutral (toes slightly lower than the ankle). */
const FOOT_REST = 78;

export interface Orient {
  /** Turns the whole figure about the vertical: 90 = facing +x (its original left). */
  yaw?: number;
  /** Tips it forward about its left–right axis: 90 = lying face down (head toward +z), −90 = lying face up (head toward −z). */
  pitch?: number;
  /** Rolls it about its front–back axis: 90 = lying on its right side (head toward −x). */
  roll?: number;
}
type Three = number | [number, number, number];
export interface SpineSpec {
  /** Flexion (+ forward, − arching back). A number is shared out 30/40/30 over the lower back, mid back and upper back. */
  flex?: Three;
  /** Side bend (+ toward the figure's left). */
  side?: Three;
  /** Twist (+ turning the chest to the left). */
  twist?: Three;
}
export interface HeadSpec {
  /** Nodding (+ chin down / forward). */
  flex?: number;
  /** Turning (+ to the left). */
  turn?: number;
  /** Tilting (+ ear toward the left shoulder). */
  side?: number;
}
export interface ShoulderSpec {
  /** Shrug (+ up, − down), degrees of collarbone rotation. */
  elevate?: number;
  /** Shoulder blade forward (+) or squeezed back (−), degrees. */
  protract?: number;
}
export interface ArmSpec {
  /** Upper-arm elevation: 0 = hanging, 90 = horizontal, 180 = overhead. */
  elev: number;
  /** Plane of elevation: 0 = straight out to the side, 90 = straight forward, 30 ≈ scapular plane, −90 = straight back. */
  plane?: number;
  /** Upper-arm rotation (+ internal: the forearm swings toward the body's midline). */
  rot?: number;
  /** Elbow flexion (0 = straight). */
  elbow?: number;
  /** Hand direction (world, any length). Default: continues the forearm. */
  hand?: V3;
}
export interface LegSpec {
  /** Hip flexion (+ thigh forward, − behind). */
  flex?: number;
  /** Hip abduction (+ thigh out to the side). */
  abd?: number;
  /** Hip rotation (+ internal: knee and toes turn in). */
  rot?: number;
  /** Knee flexion (0 = straight). */
  knee?: number;
  /** Ankle: + = toes pointed down (plantar flexion), − = toes pulled up. */
  ankle?: number;
  /** Toes turned out (degrees, about the shank). Default 8. */
  toeOut?: number;
}
export interface Ik {
  /** Direction the elbow / knee should point (world). */
  pole?: V3;
  /** Arms: hand direction (world). Legs: toe direction (world), or 'flat' (foot flat on the floor, toes forward). */
  hand?: V3;
  foot?: V3 | 'flat';
  /** Legs with foot 'flat': toes turned out (degrees). Default 8. */
  toeOut?: number;
}

type ArmState = { kind: 'fk'; spec: ArmSpec } | { kind: 'ik'; wrist: V3; o: Ik };
type LegState = { kind: 'fk'; spec: LegSpec } | { kind: 'ik'; ankle: V3; o: Ik };

const splitThree = (v: Three | undefined): [number, number, number] =>
  v === undefined ? [0, 0, 0] : Array.isArray(v) ? v : [0.3 * v, 0.4 * v, 0.3 * v];

/** Two-bone IK: middle joint between `a` and `c` with bones l1, l2, bending toward `pole`. Throws when out of reach. */
export function ik(a: V3, c: V3, l1: number, l2: number, pole: V3): V3 {
  const d = sub3(c, a);
  const dl = len3(d);
  if (dl > l1 + l2 + 0.05) throw new Error(`ik: target ${dl.toFixed(1)} cm away, the limb only reaches ${(l1 + l2).toFixed(1)}`);
  if (dl < Math.abs(l1 - l2) - 0.05) throw new Error(`ik: target too close (${dl.toFixed(1)} cm)`);
  const u = mul3(d, 1 / dl);
  const x = (l1 * l1 - l2 * l2 + dl * dl) / (2 * dl);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  let p = reject3(pole, u);
  if (len3(p) < 1e-6) p = reject3([0, 0, 1], u);
  return add3(a, add3(mul3(u, x), mul3(norm3(p), h)));
}

export class Figure {
  private origin: V3;
  private root: Frame;
  private spineSpec: SpineSpec = {};
  private headSpec: HeadSpec = {};
  private shoulders: Record<Side, ShoulderSpec> = { R: {}, L: {} };
  private arms: Record<Side, ArmState> = { R: { kind: 'fk', spec: { elev: 6, plane: 10, elbow: 5 } }, L: { kind: 'fk', spec: { elev: 6, plane: 10, elbow: 5 } } };
  private legs: Record<Side, LegState> = { R: { kind: 'fk', spec: { abd: 2 } }, L: { kind: 'fk', spec: { abd: 2 } } };
  private shift: V3 = [0, 0, 0];
  private palmDir: Partial<Record<Side, PalmDir>> = {};
  /** Front of the forearm when the elbow is straight, from the last solve (FK: the arm's front; IK: away from the pole). */
  private straightFront: Partial<Record<Side, V3>> = {};

  constructor(o: { pelvis: V3 } & Orient) {
    this.origin = o.pelvis;
    let f: Frame = { o: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
    f = turn(f, 'y', o.yaw ?? 0);
    f = turn(f, 'x', o.pitch ?? 0);
    f = turn(f, 'z', o.roll ?? 0);
    this.root = f;
  }

  spine(s: SpineSpec): this {
    this.spineSpec = s;
    return this;
  }
  head(h: HeadSpec): this {
    this.headSpec = h;
    return this;
  }
  shoulder(side: Sides, s: ShoulderSpec): this {
    for (const k of sidesOf(side)) this.shoulders[k] = s;
    return this;
  }
  arm(side: Sides, spec: ArmSpec): this {
    for (const k of sidesOf(side)) this.arms[k] = { kind: 'fk', spec };
    return this;
  }
  /** Wrist on a fixed point; the elbow bends toward `pole` (default: down, back and out). */
  armTo(side: Side, wrist: V3, o: Ik = {}): this {
    this.arms[side] = { kind: 'ik', wrist, o };
    return this;
  }
  leg(side: Sides, spec: LegSpec): this {
    for (const k of sidesOf(side)) this.legs[k] = { kind: 'fk', spec };
    return this;
  }
  /** Ankle on a fixed point; the knee bends toward `pole` (default: forward and a little out). */
  legTo(side: Side, ankle: V3, o: Ik = {}): this {
    this.legs[side] = { kind: 'ik', ankle, o };
    return this;
  }
  /**
   * Which way the palm faces. Draws a flat hand with a thumb and a warm palm, so the grip shows from every side.
   * Give it in every figure in which the hands hold, push or show something.
   *
   * Forearm-relative (best for moving arms, the grip stays the same through the rep):
   *   'supinated' = palm toward the front of the forearm (underhand: curl grip, chin-up),
   *   'pronated'  = palm toward the back of the forearm (overhand: pull-up, bench press, reverse curl),
   *   'neutral'   = palm toward the body's midline side of the forearm (hammer grip, thumbs up / forward).
   * World: 'up', 'down', 'forward' (+z), 'back', 'in' (toward the midline), 'out', or any direction vector.
   * Only the part across the hand counts, so a world direction works whatever the wrist angle, as long as it does
   * not run along the hand.
   */
  palm(side: Sides, dir: PalmDir): this {
    for (const k of sidesOf(side)) this.palmDir[k] = dir;
    return this;
  }

  private palmVector(k: Side, j: Record<PoseJoint, V3>): V3 | null {
    const dir = this.palmDir[k];
    if (!dir) return null;
    const sg = k === 'R' ? 1 : -1; // toward the midline is +x for the right hand
    if (typeof dir !== 'string') return dir;
    const world: Record<string, V3> = { up: [0, 1, 0], down: [0, -1, 0], forward: [0, 0, 1], back: [0, 0, -1], in: [sg, 0, 0], out: [-sg, 0, 0] };
    if (world[dir]) return world[dir];
    // Front (flexion side) of the forearm: toward the upper arm when the elbow is bent, else opposite the elbow's point.
    const sh = j[`shoulder${k}`];
    const el = j[`elbow${k}`];
    const fore = norm3(sub3(j[`wrist${k}`], el));
    const upper = norm3(sub3(el, sh));
    const bent = dot3(upper, fore) < Math.cos(15 * DEG);
    const ant = bent ? norm3(reject3(sub3(sh, el), fore)) : norm3(reject3(this.straightFront[k] ?? [0, 0, 1], fore));
    if (dir === 'supinated') return ant;
    if (dir === 'pronated') return mul3(ant, -1);
    // Neutral: a quarter turn from supinated toward the midline side of the forearm.
    const across = norm3(cross3(fore, ant));
    const medial = sub3(mid3(j.shoulderR, j.shoulderL), sh);
    return dot3(across, medial) >= 0 ? across : mul3(across, -1);
  }
  /** Moves the whole figure so that `joint` lands on `target` (IK targets stay where they are). */
  at(joint: PoseJoint, target: V3): this {
    this.shift = [0, 0, 0];
    const now = this.joints()[joint];
    this.shift = sub3(target, now);
    return this;
  }

  // ---------------------------------------------------------------- solving

  private frames() {
    const pelvis = add3(this.origin, this.shift);
    const pf: Frame = { ...this.root, o: pelvis };
    const flex = splitThree(this.spineSpec.flex);
    const side = splitThree(this.spineSpec.side);
    const twist = splitThree(this.spineSpec.twist);
    const seg: Frame[] = [];
    let f = pf;
    const lengths = [L.lumbar, L.thorax, L.neck];
    for (let i = 0; i < 3; i++) {
      f = turn(turn(turn(f, 'x', SPINE_REST[i] + flex[i]), 'z', -side[i]), 'y', twist[i]);
      const o = madd3(f.o, f.y, lengths[i]);
      f = { ...f, o };
      seg.push(f);
    }
    const [lumbar, thorax, neck] = seg;
    let hf = turn(neck, 'x', HEAD_REST + (this.headSpec.flex ?? 0));
    hf = turn(turn(hf, 'y', this.headSpec.turn ?? 0), 'z', -(this.headSpec.side ?? 0));
    const head = { ...hf, o: madd3(neck.o, hf.y, L.head) };
    return { pelvis: pf, lumbar, thorax, neck, head };
  }

  /** Body frames for placing props: pelvis, chest (upper trunk, origin at the neck), head. */
  frame(which: 'pelvis' | 'chest' | 'head'): Frame {
    const f = this.frames();
    return which === 'pelvis' ? f.pelvis : which === 'chest' ? f.neck : f.head;
  }

  joints(): Record<PoseJoint, V3> {
    const F = this.frames();
    const j = {} as Record<PoseJoint, V3>;
    j.pelvis = F.pelvis.o;
    j.lumbar = F.lumbar.o;
    j.thorax = F.thorax.o;
    j.neck = F.neck.o;
    j.head = F.head.o;
    const up = F.neck; // upper-trunk frame: arms are measured in it
    for (const s of ['R', 'L'] as const) {
      const sgn = s === 'R' ? 1 : -1;
      // Shoulder girdle.
      const sh = this.shoulders[s];
      let off: V3 = [SHOULDER_REST[0] * sgn, SHOULDER_REST[1], SHOULDER_REST[2]];
      off = rotate3(off, [0, 0, 1], -sgn * (sh.elevate ?? 0) * DEG);
      off = rotate3(off, [0, 1, 0], sgn * (sh.protract ?? 0) * DEG);
      j[`shoulder${s}`] = add3(up.o, inF(up, off));
      // Arm.
      const lat = mul3(up.x, -sgn);
      const down = mul3(up.y, -1);
      const a = this.arms[s];
      if (a.kind === 'fk') {
        const { elev, plane = 0, rot = 0, elbow = 0, hand } = a.spec;
        const p = add3(mul3(lat, Math.cos(plane * DEG)), mul3(up.z, Math.sin(plane * DEG)));
        const d = norm3(add3(mul3(down, Math.cos(elev * DEG)), mul3(p, Math.sin(elev * DEG))));
        const k = cross3(down, p);
        let ant = len3(k) < 1e-9 ? up.z : rotate3(up.z, norm3(k), elev * DEG);
        ant = internal(ant, d, mul3(lat, -1), rot);
        this.straightFront[s] = ant;
        const fore = norm3(add3(mul3(d, Math.cos(elbow * DEG)), mul3(ant, Math.sin(elbow * DEG))));
        j[`elbow${s}`] = madd3(j[`shoulder${s}`], d, L.upperArm);
        j[`wrist${s}`] = madd3(j[`elbow${s}`], fore, L.forearm);
        j[`hand${s}`] = madd3(j[`wrist${s}`], hand ? norm3(hand) : fore, L.hand);
      } else {
        const pole = a.o.pole ?? add3(add3(mul3(up.z, -1), mul3(up.y, -0.4)), mul3(lat, 0.6));
        this.straightFront[s] = mul3(pole, -1);
        j[`elbow${s}`] = ik(j[`shoulder${s}`], a.wrist, L.upperArm, L.forearm, pole);
        j[`wrist${s}`] = a.wrist;
        const fore = norm3(sub3(a.wrist, j[`elbow${s}`]));
        j[`hand${s}`] = madd3(a.wrist, a.o.hand ? norm3(a.o.hand) : fore, L.hand);
      }
      // Leg.
      const pf = F.pelvis;
      const llat = mul3(pf.x, -sgn);
      j[`hip${s}`] = madd3(pf.o, llat, L.pelvisHip);
      const g = this.legs[s];
      if (g.kind === 'fk') {
        const { flex = 0, abd = 0, rot = 0, knee = 0, ankle = 0, toeOut = 8 } = g.spec;
        const pdown = mul3(pf.y, -1);
        // Abduction swings the thigh out to the side, then flexion swings it forward (so a flexed, abducted hip keeps
        // its knee out, as in a squat).
        const abAxis = mul3(pf.z, -sgn); // R: about −z swings the thigh toward −x (out)
        let d = rotate3(pdown, abAxis, abd * DEG);
        let ant = pf.z;
        d = rotate3(d, mul3(pf.x, -1), flex * DEG);
        ant = norm3(reject3(rotate3(ant, mul3(pf.x, -1), flex * DEG), d));
        ant = internal(ant, d, mul3(llat, -1), rot);
        const shank = norm3(add3(mul3(d, Math.cos(knee * DEG)), mul3(ant, -Math.sin(knee * DEG))));
        const shankAnt = norm3(add3(mul3(ant, Math.cos(knee * DEG)), mul3(d, Math.sin(knee * DEG))));
        j[`knee${s}`] = madd3(j[`hip${s}`], d, L.thigh);
        j[`ankle${s}`] = madd3(j[`knee${s}`], shank, L.shank);
        let foot = norm3(add3(mul3(shank, Math.cos((FOOT_REST - ankle) * DEG)), mul3(shankAnt, Math.sin((FOOT_REST - ankle) * DEG))));
        foot = rotate3(foot, shank, sgn * toeOut * DEG);
        j[`toe${s}`] = madd3(j[`ankle${s}`], foot, L.foot);
      } else {
        const pole = g.o.pole ?? add3(pf.z, mul3(llat, 0.25));
        j[`knee${s}`] = ik(j[`hip${s}`], g.ankle, L.thigh, L.shank, pole);
        j[`ankle${s}`] = g.ankle;
        j[`toe${s}`] = madd3(g.ankle, toeDir(g.o, pf, j[`knee${s}`], g.ankle, sgn), L.foot);
      }
    }
    return j;
  }

  j(name: PoseJoint): V3 {
    return this.joints()[name];
  }

  /** The finished pose (all joints). `view` is the default camera; marks are drawn only there. */
  pose(view: PoseView, x: { props?: Prop[]; marks?: Mark[]; note?: string; floor?: boolean; camera?: { yaw: number; pitch: number } } = {}): Pose {
    const j = this.joints();
    const joints: Pose['joints'] = {};
    for (const k of POSE_JOINTS) joints[k] = j[k];
    // Palms: the part across the hand, 10 cm long so that rounding to 0.1 keeps the direction to within a degree.
    const palms: NonNullable<Pose['palms']> = {};
    for (const k of ['R', 'L'] as const) {
      const d = this.palmVector(k, j);
      if (!d) continue;
      const across = reject3(d, norm3(sub3(j[`hand${k}`], j[`wrist${k}`])));
      if (len3(across) < 0.3) throw new Error(`palm(${k}): the direction runs along the hand; give the way the palm faces`);
      palms[k] = mul3(norm3(across), 10);
    }
    return {
      view,
      ...(x.camera ? { camera: x.camera } : {}),
      ...(x.floor === false ? { floor: false } : {}),
      ...(x.note ? { note: x.note } : {}),
      joints,
      ...(palms.R || palms.L ? { palms } : {}),
      ...(x.props?.length ? { props: x.props } : {}),
      ...(x.marks?.length ? { marks: x.marks } : {}),
    };
  }
}

function sidesOf(s: Sides): Side[] {
  return s === 'both' ? ['R', 'L'] : [s];
}

/** Rotates the limb's front vector about the limb by `deg` toward `medial` (internal rotation +). */
function internal(ant: V3, axis: V3, medial: V3, deg: number): V3 {
  if (!deg) return ant;
  const sign = dot3(cross3(axis, ant), medial) >= 0 ? 1 : -1;
  return rotate3(ant, axis, sign * deg * DEG);
}

function toeDir(o: Ik, pf: Frame, knee: V3, ankle: V3, sgn: number): V3 {
  if (o.foot && o.foot !== 'flat') return norm3(o.foot);
  if (o.foot === 'flat') {
    // Toes forward (the pelvis's front, levelled), turned out a little, 4 cm lower than the ankle.
    let fwd = norm3([pf.z[0], 0, pf.z[2]]);
    if (len3(fwd) < 1e-6) fwd = [0, 0, 1];
    fwd = rotate3(fwd, [0, 1, 0], -sgn * (o.toeOut ?? 8) * DEG);
    const h = Math.sqrt(L.foot * L.foot - 16);
    return norm3([fwd[0] * h, -4, fwd[2] * h]);
  }
  // Neutral ankle: 78° from the shank toward the knee's front.
  const shank = norm3(sub3(ankle, knee));
  const front = norm3(reject3(pf.z, shank));
  return norm3(add3(mul3(shank, Math.cos(FOOT_REST * DEG)), mul3(front, Math.sin(FOOT_REST * DEG))));
}

export function figure(o: { pelvis: V3 } & Orient): Figure {
  return new Figure(o);
}

/** Flat foot helper: ankle position for a foot flat on a surface at height `y` (ankle is 7 cm above the sole). */
export const ankleOn = (x: number, z: number, y = 0): V3 => [x, y + 7, z];

/** Mirror a point to the other side (x → −x). */
export const mirrorX = (p: V3): V3 => [-p[0], p[1], p[2]];
