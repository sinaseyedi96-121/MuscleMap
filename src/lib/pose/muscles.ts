/**
 * Muscles painted on the 3D mannequin, colored by their role in an exercise (the same code as the body maps:
 * primary red, secondary yellow hatching, stabilizer blue dots, every other muscle gray).
 *
 * Each muscle is one or more patches on the surface of a body segment: a limb (a cylinder along a bone) or the
 * torso (elliptical cross-sections along the spine). A patch spans a range along the segment and an angle range
 * around it (0° = front, 90° = the side's own lateral, 180° = back, −90° = medial). Only the half of the surface
 * that faces the camera is drawn, so the shapes stay right from any side and in every frame of the motion.
 * The shapes are simplified on purpose: they show where each muscle is, not anatomical detail.
 */
import type { PoseJoint } from '../../schema/constants';
import type { Role } from '../../schema/constants';
import { LIMB_WIDTH as W } from './style';
import { add3, cross3, dot3, len3, lerp3, madd3, mid3, mul3, norm3, reject3, sub3, anyPerp3, type V3 } from './vec3';

export type LimbSeg = 'upperArm' | 'forearm' | 'thigh' | 'shank';
export type Profile = 'spindle' | 'top' | 'bottom' | 'band';

export interface Patch {
  /** Segment the patch is painted on. */
  on: LimbSeg | 'torso';
  /** Range along the segment: limbs 0 (proximal joint) → 1; torso 0 (neck) → 5 (below the pelvis). */
  from: number;
  to: number;
  /** Centre angle at `from` and at `to` (deg), so a patch can spiral (sartorius). */
  angle: number;
  angleTo?: number;
  /** Half width in degrees at the widest point. */
  half: number;
  /** Width along the patch: spindle (narrow ends), top (widest at `from`), bottom (widest at `to`), band (even). */
  profile?: Profile;
}

/** Patches of every muscle, listed back to front within a segment (later ones are drawn on top). */
export const MUSCLE_PATCHES: Record<string, Patch[]> = {
  // ---- torso, back
  'latissimus-dorsi': [{ on: 'torso', from: 1.9, to: 3.5, angle: 112, angleTo: 160, half: 30, profile: 'top' }],
  'erector-spinae': [{ on: 'torso', from: 2.1, to: 4.4, angle: 171, half: 9 }],
  'trapezius-lower': [{ on: 'torso', from: 1.6, to: 2.8, angle: 160, angleTo: 175, half: 14, profile: 'top' }],
  'trapezius-middle': [{ on: 'torso', from: 1.05, to: 1.75, angle: 160, half: 20 }],
  'trapezius-upper': [{ on: 'torso', from: 0, to: 1.2, angle: 140, angleTo: 125, half: 34, profile: 'bottom' }],
  infraspinatus: [{ on: 'torso', from: 1.35, to: 2.05, angle: 128, half: 17 }],
  'teres-minor': [{ on: 'torso', from: 1.6, to: 2.0, angle: 108, half: 8 }],
  'teres-major': [{ on: 'torso', from: 1.85, to: 2.35, angle: 102, half: 10 }],
  // ---- torso, front and sides
  'serratus-anterior': [{ on: 'torso', from: 1.9, to: 2.75, angle: 78, half: 12 }],
  'external-oblique': [{ on: 'torso', from: 2.5, to: 4.1, angle: 55, half: 24 }],
  'rectus-abdominis': [{ on: 'torso', from: 2.25, to: 4.6, angle: 9, half: 9 }],
  'pectoralis-major-sternocostal': [{ on: 'torso', from: 1.45, to: 2.45, angle: 30, half: 28, profile: 'top' }],
  'pectoralis-major-clavicular': [{ on: 'torso', from: 1.0, to: 1.6, angle: 32, half: 26 }],
  // ---- hips (torso, lowest sections)
  'gluteus-medius': [{ on: 'torso', from: 3.8, to: 4.6, angle: 112, half: 20 }],
  'gluteus-maximus': [{ on: 'torso', from: 4.0, to: 5.0, angle: 148, half: 30, profile: 'bottom' }],
  // ---- deep torso muscles (drawn only when they have a role, over the surface)
  supraspinatus: [{ on: 'torso', from: 0.9, to: 1.3, angle: 135, half: 16 }],
  subscapularis: [{ on: 'torso', from: 1.4, to: 2.1, angle: 118, half: 10 }],
  rhomboids: [{ on: 'torso', from: 1.2, to: 2.0, angle: 158, half: 9 }],
  'pectoralis-minor': [{ on: 'torso', from: 1.3, to: 2.0, angle: 45, half: 13 }],
  'quadratus-lumborum': [{ on: 'torso', from: 3.0, to: 3.9, angle: 145, half: 10 }],
  multifidus: [{ on: 'torso', from: 3.0, to: 4.4, angle: 176, half: 4 }],
  'internal-oblique': [{ on: 'torso', from: 3.0, to: 4.2, angle: 48, half: 20 }],
  'transversus-abdominis': [{ on: 'torso', from: 3.0, to: 4.3, angle: 30, half: 32 }],
  iliopsoas: [{ on: 'torso', from: 4.2, to: 5.0, angle: 28, half: 12 }],
  'gluteus-minimus': [{ on: 'torso', from: 4.0, to: 4.5, angle: 100, half: 12 }],

  // ---- upper arm
  'triceps-long-head': [{ on: 'upperArm', from: 0.22, to: 0.9, angle: -150, half: 34 }],
  'triceps-lateral-head': [{ on: 'upperArm', from: 0.25, to: 0.82, angle: 140, half: 30 }],
  'biceps-short-head': [{ on: 'upperArm', from: 0.3, to: 0.92, angle: -22, half: 26 }],
  'biceps-long-head': [{ on: 'upperArm', from: 0.3, to: 0.92, angle: 22, half: 26 }],
  'deltoid-posterior': [{ on: 'upperArm', from: 0, to: 0.45, angle: 150, half: 36, profile: 'top' }],
  'deltoid-anterior': [{ on: 'upperArm', from: 0, to: 0.45, angle: 30, half: 36, profile: 'top' }],
  'deltoid-lateral': [{ on: 'upperArm', from: 0, to: 0.5, angle: 90, half: 32, profile: 'top' }],
  brachialis: [{ on: 'upperArm', from: 0.55, to: 0.95, angle: 62, half: 22 }],
  'triceps-medial-head': [{ on: 'upperArm', from: 0.6, to: 0.95, angle: 180, half: 24 }],

  // ---- forearm (front = palm side)
  'wrist-flexors': [{ on: 'forearm', from: 0.05, to: 0.8, angle: -25, half: 55, profile: 'top' }],
  'wrist-extensors': [{ on: 'forearm', from: 0.05, to: 0.8, angle: 155, half: 55, profile: 'top' }],
  brachioradialis: [{ on: 'forearm', from: 0, to: 0.72, angle: 70, half: 28, profile: 'top' }],

  // ---- thigh
  'adductor-magnus': [{ on: 'thigh', from: 0.08, to: 0.75, angle: -115, half: 30 }],
  'biceps-femoris-long-head': [{ on: 'thigh', from: 0.12, to: 0.92, angle: 150, half: 26 }],
  semimembranosus: [{ on: 'thigh', from: 0.3, to: 0.95, angle: -140, half: 20 }],
  semitendinosus: [{ on: 'thigh', from: 0.12, to: 0.9, angle: -168, half: 16 }],
  'vastus-lateralis': [{ on: 'thigh', from: 0.12, to: 0.95, angle: 65, half: 34 }],
  'vastus-medialis': [{ on: 'thigh', from: 0.5, to: 0.95, angle: -45, half: 30, profile: 'bottom' }],
  'rectus-femoris': [{ on: 'thigh', from: 0.08, to: 0.9, angle: 2, half: 22 }],
  'adductor-longus': [{ on: 'thigh', from: 0.02, to: 0.45, angle: -58, half: 20, profile: 'top' }],
  pectineus: [{ on: 'thigh', from: 0, to: 0.16, angle: -32, half: 15 }],
  gracilis: [{ on: 'thigh', from: 0.04, to: 0.96, angle: -92, half: 9 }],
  'tensor-fasciae-latae': [{ on: 'thigh', from: 0, to: 0.24, angle: 72, half: 18, profile: 'top' }],
  sartorius: [{ on: 'thigh', from: 0.03, to: 0.95, angle: 55, angleTo: -105, half: 8 }],
  'vastus-intermedius': [{ on: 'thigh', from: 0.2, to: 0.85, angle: 20, half: 20 }],
  'adductor-brevis': [{ on: 'thigh', from: 0.05, to: 0.35, angle: -75, half: 15 }],
  'biceps-femoris-short-head': [{ on: 'thigh', from: 0.55, to: 0.92, angle: 118, half: 18 }],

  // ---- lower leg (front = where the toes point)
  soleus: [{ on: 'shank', from: 0.3, to: 0.86, angle: 180, half: 60 }],
  'tibialis-anterior': [{ on: 'shank', from: 0.05, to: 0.78, angle: 32, half: 24 }],
  'gastrocnemius-lateral': [{ on: 'shank', from: 0.02, to: 0.52, angle: 150, half: 30 }],
  'gastrocnemius-medial': [{ on: 'shank', from: 0.02, to: 0.58, angle: -150, half: 32 }],
};

/**
 * Tendons (data/tendons.json), drawn over the muscles in ivory when the reader turns them on. They sit on the same
 * segments as the muscles, so they move with the figure. Simplified and a little wider than life, like the map.
 */
export const TENDON_PATCHES: Record<string, Patch[]> = {
  'rotator-cuff': [{ on: 'upperArm', from: 0, to: 0.13, angle: 95, half: 55, profile: 'top' }],
  'biceps-shoulder': [{ on: 'upperArm', from: 0.04, to: 0.36, angle: 12, half: 9, profile: 'band' }],
  pectoralis: [{ on: 'upperArm', from: 0.14, to: 0.3, angle: -25, half: 34, profile: 'band' }],
  'biceps-elbow': [
    { on: 'upperArm', from: 0.86, to: 1, angle: 0, half: 34, profile: 'band' },
    { on: 'forearm', from: 0, to: 0.12, angle: 5, half: 34, profile: 'top' },
  ],
  triceps: [{ on: 'upperArm', from: 0.62, to: 1, angle: 180, half: 46, profile: 'bottom' }],
  'wrist-extensor-origin': [{ on: 'forearm', from: 0, to: 0.2, angle: 115, half: 24, profile: 'band' }],
  'wrist-flexor-origin': [{ on: 'forearm', from: 0, to: 0.2, angle: -75, half: 24, profile: 'band' }],
  'finger-flexors': [-28, 0, 28].map((angle) => ({ on: 'forearm' as const, from: 0.72, to: 1, angle, half: 9, profile: 'band' as const })),
  gluteal: [{ on: 'thigh', from: 0, to: 0.12, angle: 95, half: 26, profile: 'top' }],
  adductors: [{ on: 'thigh', from: 0.02, to: 0.16, angle: -62, half: 16, profile: 'band' }],
  'hamstring-origin': [{ on: 'thigh', from: 0, to: 0.2, angle: 180, half: 48, profile: 'band' }],
  'hamstring-knee': [
    { on: 'thigh', from: 0.82, to: 1, angle: 142, half: 9, profile: 'band' },
    { on: 'thigh', from: 0.82, to: 1, angle: -142, half: 9, profile: 'band' },
  ],
  quadriceps: [{ on: 'thigh', from: 0.82, to: 0.95, angle: 0, half: 48, profile: 'band' }],
  patellar: [{ on: 'shank', from: 0.03, to: 0.18, angle: 0, half: 46, profile: 'band' }],
  'tibialis-anterior': [{ on: 'shank', from: 0.7, to: 1, angle: 12, angleTo: -15, half: 12, profile: 'band' }],
  achilles: [{ on: 'shank', from: 0.58, to: 1, angle: 180, half: 52, profile: 'band' }],
};
export const TENDON_FILL = { fill: '#F6ECD2', line: '#2A2417' } as const;

/** Deep muscles: drawn see-through over the surface, and only when they have a role. */
export const DEEP_MUSCLES = new Set([
  'supraspinatus',
  'subscapularis',
  'rhomboids',
  'pectoralis-minor',
  'quadratus-lumborum',
  'multifidus',
  'internal-oblique',
  'transversus-abdominis',
  'iliopsoas',
  'gluteus-minimus',
  'brachialis',
  'triceps-medial-head',
  'vastus-intermedius',
  'adductor-brevis',
  'biceps-femoris-short-head',
]);

/** Fills, the same colors as the body maps (tokens.css). Patterns are defined inside each figure. */
export const MUSCLE_FILL: Record<Role | 'off', string> = {
  primary: '#E8442E',
  secondary: 'url(#pm-hatch)',
  stabilizer: 'url(#pm-dots)',
  off: '#7C8594',
};
export const MUSCLE_BASE = { near: '#646D7B', far: '#4B535F', line: '#0B0D11' } as const;

/** Pattern definitions for the hatching and dots (in cm, the figure's units). */
export function muscleDefs(): string {
  const p = 2.6;
  return (
    `<defs><pattern id="pm-hatch" patternUnits="userSpaceOnUse" width="${p}" height="${p}" patternTransform="rotate(45)">` +
    `<rect width="${p}" height="${p}" fill="#3A331B"/><rect width="${p / 2}" height="${p}" fill="#FFE066"/></pattern>` +
    `<pattern id="pm-dots" patternUnits="userSpaceOnUse" width="${p}" height="${p}">` +
    `<rect width="${p}" height="${p}" fill="#13263D"/><circle cx="${p / 4}" cy="${p / 4}" r="${p * 0.21}" fill="#3E9BFF"/>` +
    `<circle cx="${(3 * p) / 4}" cy="${(3 * p) / 4}" r="${p * 0.21}" fill="#3E9BFF"/></pattern></defs>`
  );
}

// ------------------------------------------------------------------------------------ frames

/** Rotates w by the smallest rotation that takes unit vector u to unit vector v. */
function swing(u: V3, v: V3, w: V3): V3 {
  const k = cross3(u, v);
  const s = len3(k);
  const c = dot3(u, v);
  if (s < 1e-6) {
    if (c > 0) return w;
    const p = anyPerp3(u);
    return sub3(mul3(p, 2 * dot3(w, p)), w); // 180° about p
  }
  const kh = mul3(k, 1 / s);
  return add3(add3(mul3(w, c), mul3(cross3(kh, w), s)), mul3(kh, dot3(kh, w) * (1 - c)));
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A front direction perpendicular to `axis`: `pref` when it is clearly defined (weight w), else `fallback`. */
function blendFront(axis: V3, pref: V3 | null, w: number, fallback: V3): V3 {
  const fb = reject3(fallback, axis);
  const base = len3(fb) > 1e-6 ? norm3(fb) : anyPerp3(axis);
  if (!pref || w <= 0) return base;
  const pr = reject3(pref, axis);
  if (len3(pr) < 1e-6) return base;
  const m = lerp3(base, norm3(pr), w);
  return len3(m) > 1e-6 ? norm3(m) : norm3(pr);
}

export interface LimbFrame {
  a: V3;
  b: V3;
  r: number;
  front: V3;
  lat: V3;
}

/** The torso's cross-sections: centre, spine direction, left reference, lateral and front radius. */
export type Section = [V3, V3, V3, number, number];

export function torsoSections(J: Record<PoseJoint, V3>): Section[] {
  const lt = norm3(sub3(J.shoulderL, J.shoulderR));
  const lb = norm3(sub3(J.hipL, J.hipR));
  const shHalf = len3(sub3(J.shoulderL, J.shoulderR)) / 2;
  const hipHalf = len3(sub3(J.hipL, J.hipR)) / 2;
  const tN = norm3(sub3(J.neck, J.thorax));
  const tT = norm3(sub3(J.neck, J.lumbar));
  const tL = norm3(sub3(J.thorax, J.pelvis));
  const tP = norm3(sub3(J.lumbar, J.pelvis));
  return [
    [madd3(J.neck, tN, 1), tN, lt, 6.5, 8],
    [madd3(mid3(J.shoulderR, J.shoulderL), tN, -2.5), tN, lt, shHalf + 4, 10.5],
    [J.thorax, tT, lt, 14.5, 14],
    [J.lumbar, tL, norm3(lerp3(lt, lb, 0.5)), 12.5, 12],
    [J.pelvis, tP, lb, hipHalf + 7.5, 13],
    [madd3(J.pelvis, tP, -8), tP, lb, hipHalf + 3, 10],
  ];
}

function sectionFrame([c, u, leftRef, a, b]: Section): { c: V3; l: V3; f: V3; a: number; b: number } {
  const l = norm3(reject3(leftRef, u));
  return { c, l, f: cross3(l, u), a, b };
}

/** Frames of the four limb segments of one side. */
export function limbFrames(J: Record<PoseJoint, V3>, palm: V3 | undefined, side: 'R' | 'L'): Record<LimbSeg, LimbFrame> {
  const sh = J[`shoulder${side}`];
  const el = J[`elbow${side}`];
  const wr = J[`wrist${side}`];
  const hp = J[`hip${side}`];
  const kn = J[`knee${side}`];
  const an = J[`ankle${side}`];
  const to = J[`toe${side}`];
  const sgn = side === 'R' ? 1 : -1;
  const latOf = (axis: V3, front: V3) => mul3(cross3(axis, front), sgn);

  // Torso and pelvis frames: the rest frame of the arms and legs.
  const up = norm3(sub3(J.neck, J.thorax));
  const l = norm3(reject3(sub3(J.shoulderL, J.shoulderR), up));
  const fwd = cross3(l, up);
  const pUp = norm3(sub3(J.lumbar, J.pelvis));
  const pl = norm3(reject3(sub3(J.hipL, J.hipR), pUp));
  const pFwd = cross3(pl, pUp);
  const down = mul3(up, -1);
  const pDown = mul3(pUp, -1);

  // Upper arm: the forearm marks the front once the elbow is bent; otherwise the torso's front swung with the arm.
  const ua = norm3(sub3(el, sh));
  const fa = norm3(sub3(wr, el));
  const elbowBend = len3(reject3(fa, ua));
  const uaFront = blendFront(ua, fa, smooth(0.2, 0.5, elbowBend), swing(down, ua, fwd));
  // Forearm: the flexors follow the palm; without a palm, the upper arm's frame bent at the elbow.
  const faFront = blendFront(fa, palm ?? null, palm ? 1 : 0, swing(ua, fa, uaFront));
  // Thigh: the shank bends backwards, so the front is opposite to it once the knee is bent.
  const th = norm3(sub3(kn, hp));
  const sk = norm3(sub3(an, kn));
  const kneeBend = len3(reject3(sk, th));
  const thFront = blendFront(th, mul3(sk, -1), smooth(0.2, 0.5, kneeBend), swing(pDown, th, pFwd));
  // Shank: the foot points forward.
  const skFront = blendFront(sk, sub3(to, an), 1, swing(th, sk, thFront));

  const frame = (a: V3, b: V3, width: number, front: V3): LimbFrame => {
    const axis = norm3(sub3(b, a));
    return { a, b, r: width / 2, front, lat: latOf(axis, front) };
  };
  return {
    upperArm: frame(sh, el, W.upperArm, uaFront),
    forearm: frame(el, wr, W.forearm, faFront),
    thigh: frame(hp, kn, W.thigh, thFront),
    shank: frame(kn, an, W.shank, skFront),
  };
}

// ------------------------------------------------------------------------------------ patches

const DEG = Math.PI / 180;
const wrapDeg = (x: number) => ((((x + 180) % 360) + 360) % 360) - 180;

function widthAt(p: Patch, s: number): number {
  switch (p.profile ?? 'spindle') {
    case 'top':
      return Math.pow(Math.max(0, 1 - Math.pow(s, 2.2)), 0.55);
    case 'band':
      return 1;
    case 'bottom':
      return Math.pow(Math.max(0, 1 - Math.pow(1 - s, 2.2)), 0.55);
    default:
      return Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.6);
  }
}

/**
 * Outline (3D points) of the visible part of a patch, or null when none of it faces the camera.
 * `surface(t, angle)` gives a point on the segment; `visibleCentre(t)` the angle facing the camera there.
 */
function patchOutline(p: Patch, surface: (t: number, deg: number) => V3, visibleCentre: (t: number) => number | null, n = 12): V3[] | null {
  const lo: V3[] = [];
  const hi: V3[] = [];
  let any = false;
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const t = p.from + (p.to - p.from) * s;
    const c = p.angle + ((p.angleTo ?? p.angle) - p.angle) * s;
    const w = p.half * widthAt(p, s);
    const v = visibleCentre(t);
    let a0 = c - w;
    let a1 = c + w;
    if (v !== null) {
      // Work relative to the visible centre: the visible half is [−90°, 90°] around it.
      const rc = wrapDeg(c - v);
      const r0 = Math.max(rc - w, -90);
      const r1 = Math.min(rc + w, 90);
      if (r0 < r1) any = true;
      const m = Math.max(-90, Math.min(90, rc));
      a0 = v + (r0 < r1 ? r0 : m);
      a1 = v + (r0 < r1 ? r1 : m);
    } else any = true;
    lo.push(surface(t, a0));
    hi.push(surface(t, a1));
  }
  return any ? [...lo, ...hi.reverse()] : null;
}

export interface PaintedPatch {
  muscle: string;
  pts: V3[];
  deep: boolean;
}

/** Visible patches on one limb segment. `toCam` points from the scene to the camera. */
export function limbPatches(seg: LimbSeg, f: LimbFrame, toCam: V3, show: (id: string) => boolean, source = MUSCLE_PATCHES): PaintedPatch[] {
  const surface = (t: number, deg: number): V3 => {
    const base = lerp3(f.a, f.b, t);
    return madd3(madd3(base, f.front, f.r * Math.cos(deg * DEG)), f.lat, f.r * Math.sin(deg * DEG));
  };
  const fv = dot3(f.front, toCam);
  const lv = dot3(f.lat, toCam);
  const vis = Math.hypot(fv, lv) < 1e-3 ? null : Math.atan2(lv, fv) / DEG;
  return collect(seg, surface, () => vis, show, source);
}

/** Visible patches on the torso, for one side ('R' or 'L'). */
export function torsoPatches(sections: Section[], toCam: V3, side: 'R' | 'L', show: (id: string) => boolean): PaintedPatch[] {
  const frames = sections.map(sectionFrame);
  const at = (h: number) => {
    const i = Math.max(0, Math.min(frames.length - 2, Math.floor(h)));
    const k = Math.max(0, Math.min(1, h - i));
    const A = frames[i];
    const B = frames[i + 1];
    return {
      c: lerp3(A.c, B.c, k),
      l: norm3(lerp3(A.l, B.l, k)),
      f: norm3(lerp3(A.f, B.f, k)),
      a: A.a + (B.a - A.a) * k,
      b: A.b + (B.b - A.b) * k,
    };
  };
  const sg = side === 'L' ? 1 : -1;
  const surface = (h: number, deg: number): V3 => {
    const s = at(h);
    return madd3(madd3(s.c, s.f, s.b * Math.cos(deg * DEG)), s.l, sg * s.a * Math.sin(deg * DEG));
  };
  const visibleCentre = (h: number): number | null => {
    const s = at(h);
    // Normal of the ellipse at angle θ ∝ cosθ/b · f + sinθ/a · (sg·l).
    const fv = dot3(s.f, toCam) / s.b;
    const lv = (sg * dot3(s.l, toCam)) / s.a;
    return Math.hypot(fv, lv) < 1e-6 ? null : Math.atan2(lv, fv) / DEG;
  };
  return collect('torso', surface, visibleCentre, show);
}

function collect(on: Patch['on'], surface: (t: number, deg: number) => V3, visibleCentre: (t: number) => number | null, show: (id: string) => boolean, source = MUSCLE_PATCHES): PaintedPatch[] {
  const out: PaintedPatch[] = [];
  const deepLast: PaintedPatch[] = [];
  for (const [muscle, patches] of Object.entries(source)) {
    if (!show(muscle)) continue;
    const deep = DEEP_MUSCLES.has(muscle);
    for (const p of patches) {
      if (p.on !== on) continue;
      const pts = patchOutline(p, surface, visibleCentre);
      if (pts) (deep ? deepLast : out).push({ muscle, pts, deep });
    }
  }
  return [...out, ...deepLast];
}
