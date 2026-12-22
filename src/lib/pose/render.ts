import type { PoseJoint, Role } from '../../schema/constants';
import type { Mark, PointRef, Pose, Prop } from '../../schema/pose';
import { basisOf, project, sameCamera, type Basis, type Camera } from './camera';
import { add, angleDelta, fmt, hullIndices, norm, perp, scale, sub, type Vec } from './geometry';
import { normalizePose, plateRadius, resolvePoint, type NormalizedPose } from './normalize';
import { DEPTH_SHADE_SPAN, LIMB_WIDTH as W, mixColor, POSE_COLORS as C } from './style';
import { DEEP_MUSCLES, limbFrames, limbPatches, MUSCLE_BASE, MUSCLE_FILL, muscleDefs, TENDON_FILL, TENDON_PATCHES, torsoPatches, torsoSections, type LimbSeg, type PaintedPatch } from './muscles';
import { anyPerp3, cross3, dist3, dot3, len3, lerp3, madd3, mid3, mul3, norm3, reject3, sub3, type V3 } from './vec3';

export interface Ring {
  at: PoseJoint;
  kind: 'wrong' | 'right';
}

/** Screen-space box (y UP), in cm. */
export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface RenderOptions {
  /** Camera; default: the pose's own default camera. */
  camera?: Camera;
  /** Shared screen bounds so paired figures and animation frames line up. Default: this pose's bounds. */
  bounds?: Bounds;
  /** Circles around joints at risk (mistake figures). */
  rings?: Ring[];
  /** Accessible name of the figure. */
  title?: string;
  padding?: number;
  className?: string;
  /** Draw the marks (arrows, lines, angles, labels). Default: only when the camera is the pose's default camera. */
  marks?: boolean;
  /**
   * Paint the muscles on the figure, colored by role like the body maps (primary red, secondary hatching,
   * stabilizer dots, others gray). Deep muscles are shown only when they have a role. Omit for the plain figure.
   */
  muscles?: Readonly<Record<string, Role>>;
  /** Tendon ids painted over the muscles (only together with `muscles`). */
  tendons?: readonly string[];
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pt = (p: Vec) => `${fmt(p[0])},${fmt(p[1])}`;

function line(a: Vec, b: Vec, width: number, color: string, extra = ''): string {
  return `<line x1="${fmt(a[0])}" y1="${fmt(a[1])}" x2="${fmt(b[0])}" y2="${fmt(b[1])}" stroke="${color}" stroke-width="${fmt(width)}" stroke-linecap="round"${extra}/>`;
}
function circle(c: Vec, r: number, fill: string, extra = ''): string {
  return `<circle cx="${fmt(c[0])}" cy="${fmt(c[1])}" r="${fmt(r)}" fill="${fill}"${extra}/>`;
}
function polygon(points: Vec[], fill: string, stroke: string, strokeWidth: number, extra = ''): string {
  return `<polygon points="${points.map(pt).join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${fmt(strokeWidth)}" stroke-linejoin="round"${extra}/>`;
}

type Seg = [Vec, Vec, number];

/** A group of capsules drawn outline-first so the whole limb reads as one shape. */
function capsules(segs: Seg[], dots: [Vec, number][], fill: string): string {
  const o = W.outline;
  let s = '';
  for (const [a, b, w] of segs) s += line(a, b, w + 2 * o, C.outline);
  for (const [c, r] of dots) s += circle(c, r + o, C.outline);
  for (const [a, b, w] of segs) s += line(a, b, w, fill);
  for (const [c, r] of dots) s += circle(c, r, fill);
  return `<g>${s}</g>`;
}

/** Points of an ellipse (or circle) in 3D: centre, two unit axes, two radii. */
function ring3(c: V3, u: V3, v: V3, ru: number, rv: number, n = 16): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push(madd3(madd3(c, u, ru * Math.cos(a)), v, rv * Math.sin(a)));
  }
  return out;
}

/** Light direction for shading flat faces of pads and boxes (from above, a little from the front-left). */
const LIGHT = norm3([0.25, 1, 0.45]);

const LIMB_BIAS = 2;
/** Hands with palms are drawn over bars and handles crossing them (the fingers wrap around), but not over the body. */
const HAND_BIAS = 7;
const HEAD_BIAS = 1.5;
/** Pads, boxes and frames usually sit under or behind the body. */
const SUPPORT_BIAS = -3;
/** Weights held in the hand are drawn just under the hand so the grip stays visible. */
const HELD_BIAS = -4;
/** Long thin props are cut into pieces no longer than this (cm), each sorted by its own depth. */
const PIECE = 22;
/** Plates nearer to the camera than the body centre by more than this (cm) are drawn see-through. */
const XRAY_DEPTH = 25;

/** Projects with the camera basis: SVG point (y down) and depth (larger = nearer). */
interface Projector {
  basis: Basis;
  S: (p: V3) => Vec;
  depth: (p: V3) => number;
}
function projector(cam: Camera): Projector {
  const basis = basisOf(cam);
  return {
    basis,
    S: (p) => {
      const q = project(basis, p);
      return [q[0], -q[1]];
    },
    depth: (p) => dot3(p, basis.toCam),
  };
}

// ------------------------------------------------------------------------------------ bounds

interface Sample {
  p: V3;
  r: number;
  /** Long props (barbells, fixed bars) may run off the edges of the frame. */
  long?: boolean;
}

function propSamples(prop: Prop, J: Record<PoseJoint, V3>): Sample[] {
  const P = (r: PointRef) => resolvePoint(r, J);
  const ax = (a: V3 | undefined, d: V3 = [1, 0, 0]) => norm3(a ?? d);
  switch (prop.type) {
    case 'pad':
    case 'frame': {
      const a = P(prop.from);
      const b = P(prop.to);
      const r = prop.type === 'pad' ? Math.max(prop.width ?? 28, prop.thickness ?? 9) / 2 + 1 : 2;
      return [
        { p: a, r },
        { p: b, r },
      ];
    }
    case 'box': {
      const at = P(prop.at);
      const [sx, sy, sz] = prop.size;
      const out: Sample[] = [];
      for (const dx of [-1, 1]) for (const dz of [-1, 1]) for (const y of [0, sy]) out.push({ p: [at[0] + (dx * sx) / 2, at[1] + y, at[2] + (dz * sz) / 2], r: 1 });
      return out;
    }
    case 'stack': {
      const at = P(prop.at);
      const h = prop.h ?? 40;
      return [
        { p: at, r: 14 },
        { p: [at[0], at[1] + h, at[2]], r: 14 },
      ];
    }
    case 'barbell': {
      const c = P(prop.at);
      const a = ax(prop.axis);
      const half = (prop.length ?? 200) / 2;
      const r = plateRadius(prop.plates) + 1;
      return [
        { p: madd3(c, a, -half), r: 3, long: true },
        { p: madd3(c, a, half), r: 3, long: true },
        { p: madd3(c, a, -(half - 16)), r, long: true },
        { p: madd3(c, a, half - 16), r, long: true },
        { p: c, r: 3 },
      ];
    }
    case 'trapbar': {
      const c = P(prop.at);
      const out: Sample[] = [{ p: c, r: 30 }];
      const r = plateRadius(prop.plates) + 1;
      for (const s of [-1, 1]) out.push({ p: trapLocal(c, prop.yaw ?? 0, [s * 60, 0, 0]), r, long: true });
      for (const s of [-1, 1]) out.push({ p: trapLocal(c, prop.yaw ?? 0, [s * 86, 0, 0]), r: 3, long: true });
      return out;
    }
    case 'dumbbell':
      return [{ p: P(prop.at), r: 12 }];
    case 'kettlebell': {
      const h = P(prop.at);
      return [
        { p: h, r: 7 },
        { p: madd3(h, ax(prop.down, [0, -1, 0]), 12), r: 10.5 },
      ];
    }
    case 'plates':
      return [{ p: P(prop.at), r: plateRadius(prop.plates) + 1 }];
    case 'wheel': {
      const c = P(prop.at);
      const a = ax(prop.axis);
      return [
        { p: c, r: 10.5 },
        { p: madd3(c, a, -17), r: 3 },
        { p: madd3(c, a, 17), r: 3 },
      ];
    }
    case 'cable':
      return [
        { p: P(prop.from), r: 3 },
        { p: P(prop.to), r: 5 },
      ];
    case 'roller': {
      const c = P(prop.at);
      const a = ax(prop.axis);
      const half = (prop.length ?? 26) / 2;
      const r = (prop.r ?? 6) + 1;
      return [
        { p: madd3(c, a, -half), r },
        { p: madd3(c, a, half), r },
      ];
    }
    case 'bar': {
      const c = P(prop.at);
      const a = ax(prop.axis);
      const half = (prop.length ?? 120) / 2;
      return [
        { p: madd3(c, a, -half), r: 3, long: true },
        { p: madd3(c, a, half), r: 3, long: true },
        { p: c, r: 3 },
      ];
    }
  }
}

/** How far (cm) long props may reach past the body before the frame cuts them off. */
export const LONG_PROP_MARGIN = 30;

function markSamples(mark: Mark, J: Record<PoseJoint, V3>): Sample[] {
  const P = (r: PointRef) => resolvePoint(r, J);
  if (mark.type === 'label') return [{ p: P(mark.at), r: 14 }];
  if (mark.type === 'angle') return [{ p: P(mark.at), r: 22 }];
  return [
    { p: P(mark.from), r: 4 },
    { p: P(mark.to), r: 4 },
  ];
}

const emptyBounds = (): Bounds => ({ minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity });

/**
 * Screen bounds of a pose in a camera, including body thickness, props and (in its default camera) marks.
 * Barbells and fixed bars may run off the frame: they are cut LONG_PROP_MARGIN cm past the body.
 */
export function poseBounds(input: Pose | NormalizedPose, camera?: Camera, withMarks?: boolean): Bounds {
  const pose = normalizePose(input);
  const cam = camera ?? pose.camera;
  const pr = projector(cam);
  const J = pose.joints;
  const body = emptyBounds();
  const grow = (b: Bounds, s: Vec, r: number) => {
    b.minX = Math.min(b.minX, s[0] - r);
    b.maxX = Math.max(b.maxX, s[0] + r);
    b.minY = Math.min(b.minY, -s[1] - r);
    b.maxY = Math.max(b.maxY, -s[1] + r);
  };
  for (const [j, p] of Object.entries(J) as [PoseJoint, V3][]) grow(body, pr.S(p), j === 'head' ? 13 : 9);
  const b = { ...body };
  for (const prop of pose.props) {
    for (const s of propSamples(prop, J)) {
      const q = pr.S(s.p);
      if (s.long) q[0] = Math.max(body.minX - LONG_PROP_MARGIN + s.r, Math.min(body.maxX + LONG_PROP_MARGIN - s.r, q[0]));
      grow(b, q, s.r);
    }
  }
  if (withMarks ?? sameCamera(cam, pose.camera)) for (const m of pose.marks) for (const s of markSamples(m, J)) grow(b, pr.S(s.p), s.r);
  if (pose.floor && cam.pitch < 5) b.minY = Math.min(b.minY, -2);
  return b;
}

export function unionBounds(...all: Bounds[]): Bounds {
  return all.reduce(
    (acc, b) => ({
      minX: Math.min(acc.minX, b.minX),
      minY: Math.min(acc.minY, b.minY),
      maxX: Math.max(acc.maxX, b.maxX),
      maxY: Math.max(acc.maxY, b.maxY),
    }),
    emptyBounds(),
  );
}

/** Grows the bounds evenly to the given width / height ratio, keeping the centre. */
export function fitAspect(b: Bounds, aspect: number): Bounds {
  const w = b.maxX - b.minX;
  const h = b.maxY - b.minY;
  if (w / h < aspect) {
    const extra = (h * aspect - w) / 2;
    return { ...b, minX: b.minX - extra, maxX: b.maxX + extra };
  }
  const extra = (w / aspect - h) / 2;
  return { ...b, minY: b.minY - extra, maxY: b.maxY + extra };
}

// ------------------------------------------------------------------------------------ trap bar

const DEG = Math.PI / 180;
function trapLocal(c: V3, yaw: number, p: V3): V3 {
  const cy = Math.cos(yaw * DEG);
  const sy = Math.sin(yaw * DEG);
  return [c[0] + p[0] * cy + p[2] * sy, c[1] + p[1], c[2] - p[0] * sy + p[2] * cy];
}
const TRAP_HEX: V3[] = [
  [-22, 0, -35],
  [22, 0, -35],
  [44, 0, 0],
  [22, 0, 35],
  [-22, 0, 35],
  [-44, 0, 0],
];

// ------------------------------------------------------------------------------------ hands

interface HandShape {
  /** Palm direction, unit, across the hand. */
  n: V3;
  /** 8 corners of the flat hand (a thin wedge from the wrist to the fingertips). */
  box: V3[];
  palmFace: V3[];
  backFace: V3[];
  knuckles: [V3, V3];
  /** Thumb base and tip. */
  thumb: [V3, V3];
  centre: V3;
}

/** Half widths (cm) of the flat hand at the wrist and the knuckles, half its thickness, finger length past the knuckles. */
const HAND = { wrist: 3.3, knuckles: 4.3, thick: 1.5, fingers: 2.5 } as const;

/** Geometry of a hand with a known palm direction, or null (the hand is then a plain stub). */
function handShape(J: Record<PoseJoint, V3>, palms: NormalizedPose['palms'], side: 'R' | 'L'): HandShape | null {
  const palm = palms[side];
  if (!palm) return null;
  const wr = J[`wrist${side}`];
  const hd = J[`hand${side}`];
  const f = norm3(sub3(hd, wr));
  const across = reject3(palm, f);
  if (len3(across) < 0.2) return null; // palm along the fingers: no way to draw it
  const n = norm3(across);
  // Thumb side: for the right hand f × n (palm forward, fingers down → thumb out to the right, −x); mirrored on the left.
  const t = side === 'R' ? cross3(f, n) : cross3(n, f);
  const tip = madd3(hd, f, HAND.fingers);
  const at = (base: V3, half: number, side2: number, face: number) => madd3(madd3(base, t, side2 * half), n, face * HAND.thick);
  const palmFace = [at(wr, HAND.wrist, 1, 1), at(tip, HAND.knuckles, 1, 1), at(tip, HAND.knuckles, -1, 1), at(wr, HAND.wrist, -1, 1)];
  const backFace = [at(wr, HAND.wrist, 1, -1), at(tip, HAND.knuckles, 1, -1), at(tip, HAND.knuckles, -1, -1), at(wr, HAND.wrist, -1, -1)];
  const kn = madd3(hd, n, -HAND.thick);
  const base = madd3(madd3(wr, f, 2.2), t, HAND.wrist + 0.6);
  const thumbTip = madd3(madd3(madd3(base, f, 3.6), t, 1.2), n, 2.2);
  return {
    n,
    box: [...palmFace, ...backFace],
    palmFace,
    backFace,
    knuckles: [madd3(kn, t, HAND.knuckles - 0.8), madd3(kn, t, -(HAND.knuckles - 0.8))],
    thumb: [base, thumbTip],
    centre: mid3(wr, tip),
  };
}

/** True when the pose says which way at least one palm faces (the hands can then be shown close up). */
export function hasPalms(pose: NormalizedPose): boolean {
  return Boolean(pose.palms.R || pose.palms.L);
}

/**
 * Close-up framing of the hands and wrists (with the end of the forearm, so a bent wrist shows) in a camera.
 * Hands more than 45 cm apart are too far apart for a close-up: then only the figure's right hand is framed.
 */
export function handBounds(input: Pose | NormalizedPose, camera?: Camera): Bounds {
  const pose = normalizePose(input);
  const pr = projector(camera ?? pose.camera);
  const J = pose.joints;
  const both = dist3(J.handR, J.handL) <= 45;
  const b = emptyBounds();
  const grow = (p: V3, r: number) => {
    const s = pr.S(p);
    b.minX = Math.min(b.minX, s[0] - r);
    b.maxX = Math.max(b.maxX, s[0] + r);
    b.minY = Math.min(b.minY, -s[1] - r);
    b.maxY = Math.max(b.maxY, -s[1] + r);
  };
  for (const side of both ? (['R', 'L'] as const) : (['R'] as const)) {
    grow(J[`wrist${side}`], 12);
    grow(J[`hand${side}`], 12);
    grow(lerp3(J[`wrist${side}`], J[`elbow${side}`], 0.6), 8);
  }
  // At least 40 cm across, so the close-up shows the hand with its surroundings, not just a blob.
  const grow2 = (lo: number, hi: number): [number, number] => {
    const extra = Math.max(0, 40 - (hi - lo)) / 2;
    return [lo - extra, hi + extra];
  };
  [b.minX, b.maxX] = grow2(b.minX, b.maxX);
  [b.minY, b.maxY] = grow2(b.minY, b.maxY);
  return b;
}

// ------------------------------------------------------------------------------------ renderer

interface Part {
  d: number;
  s: string;
  i: number;
}

/**
 * Renders a pose as a self-contained SVG string (no ids, no styles, no scripts), so it can be inlined many
 * times on one page. Orthographic camera, painter's algorithm per body part and prop piece. Same input → same output.
 */
export function renderPoseSvg(input: Pose | NormalizedPose, opts: RenderOptions = {}): string {
  const pose = normalizePose(input);
  const cam = opts.camera ?? pose.camera;
  const pr = projector(cam);
  const { S, depth } = pr;
  const toCam = pr.basis.toCam;
  const J = pose.joints;
  const R = (ref: PointRef) => resolvePoint(ref, J);
  const showMarks = opts.marks ?? sameCamera(cam, pose.camera);

  const bounds = opts.bounds ?? poseBounds(pose, cam, showMarks);
  const padding = opts.padding ?? 6;
  const vb = [bounds.minX - padding, -bounds.maxY - padding, bounds.maxX - bounds.minX + 2 * padding, bounds.maxY - bounds.minY + 2 * padding];

  const parts: Part[] = [];
  const push = (d: number, s: string) => parts.push({ d, s, i: parts.length });

  // Body centre for depth shading: limbs behind it get darker.
  const centre3 = mid3(mid3(J.neck, J.pelvis), J.thorax);
  const centre = depth(centre3);
  // Shading compares horizontal depth (seen from above, the full depth): lower body parts are not "far" in a raised view.
  const shadeDir = cam.pitch > 60 ? toCam : basisOf({ yaw: cam.yaw, pitch: 0 }).toCam;
  const shadeCentre = dot3(centre3, shadeDir);
  const shadeOf = (ps: V3[]) => {
    const d = ps.reduce((s, p) => s + dot3(p, shadeDir), 0) / ps.length;
    return mixColor(C.far, C.near, 1 - Math.max(0, shadeCentre - d) / DEPTH_SHADE_SPAN);
  };
  const meanDepth = (ps: V3[]) => ps.reduce((s, p) => s + depth(p), 0) / ps.length;

  // ---- muscle painting ---------------------------------------------------------------------
  const roles = opts.muscles;
  const showMuscle = (id: string) => !DEEP_MUSCLES.has(id) || Boolean(roles?.[id]);
  const patchSvg = (list: PaintedPatch[]) =>
    list
      .map(
        (pp) =>
          `<polygon points="${pp.pts.map(S).map(pt).join(' ')}" fill="${MUSCLE_FILL[roles?.[pp.muscle] ?? 'off']}" stroke="${MUSCLE_BASE.line}" stroke-width="0.35" stroke-linejoin="round"${pp.deep ? ' fill-opacity="0.8" stroke-dasharray="1 0.8"' : ''}/>`,
      )
      .join('');
  const tendons = new Set(opts.tendons ?? []);
  const tendonSvg = (list: PaintedPatch[]) =>
    list.map((pp) => `<polygon points="${pp.pts.map(S).map(pt).join(' ')}" fill="${TENDON_FILL.fill}" stroke="${TENDON_FILL.line}" stroke-width="0.5" stroke-linejoin="round"/>`).join('');
  const darken = (ps: V3[]) => Math.min(0.45, (Math.max(0, shadeCentre - ps.reduce((s2, p) => s2 + dot3(p, shadeDir), 0) / ps.length) / DEPTH_SHADE_SPAN) * 0.45);
  /** A limb with its muscles: outline, then each segment far to near with its patches, then depth shading. */
  const muscleLimb = (segs: { a: V3; b: V3; w: number; seg?: LimbSeg }[], frames: Record<LimbSeg, ReturnType<typeof limbFrames>[LimbSeg]>, all: V3[]) => {
    const o = W.outline;
    let g = '';
    for (const x of segs) g += line(S(x.a), S(x.b), x.w + 2 * o, C.outline);
    const order = [...segs].sort((p, q) => depth(mid3(p.a, p.b)) - depth(mid3(q.a, q.b)));
    for (const x of order) {
      g += line(S(x.a), S(x.b), x.w, MUSCLE_BASE.near);
      if (x.seg) g += patchSvg(limbPatches(x.seg, frames[x.seg], toCam, showMuscle));
      if (x.seg && tendons.size) g += tendonSvg(limbPatches(x.seg, frames[x.seg], toCam, (id) => tendons.has(id), TENDON_PATCHES));
    }
    const k = darken(all);
    if (k > 0.01) for (const x of segs) g += line(S(x.a), S(x.b), x.w, '#000', ` stroke-opacity="${fmt(k)}"`);
    return `<g>${g}</g>`;
  };

  // ---- limbs -------------------------------------------------------------------------
  for (const side of ['R', 'L'] as const) {
    const sh = J[`shoulder${side}`];
    const el = J[`elbow${side}`];
    const wr = J[`wrist${side}`];
    const hd = J[`hand${side}`];
    const d = meanDepth([sh, el, wr, hd]);
    const hand = handShape(J, pose.palms, side);
    const segs: Seg[] = [
      [S(sh), S(el), W.upperArm],
      [S(el), S(wr), W.forearm],
    ];
    if (!hand) segs.push([S(wr), S(hd), W.hand]);
    if (roles) {
      const fr = limbFrames(J, pose.palms[side], side);
      const ms = [
        { a: sh, b: el, w: W.upperArm, seg: 'upperArm' as const },
        { a: el, b: wr, w: W.forearm, seg: 'forearm' as const },
        ...(hand ? [] : [{ a: wr, b: hd, w: W.hand }]),
      ];
      push(d + LIMB_BIAS, muscleLimb(ms, fr, [sh, el, wr, hd]));
    } else push(d + LIMB_BIAS, capsules(segs, [], shadeOf([sh, el, wr, hd])));
    if (hand) {
      // The hand is its own part, so it can sit in front of or behind a bar or handle as it should.
      const fill = shadeOf([wr, hd]);
      const o = W.outline;
      const corners = hand.box.map(S);
      const hull = hullIndices(corners).map((k) => corners[k]);
      const facing = dot3(hand.n, toCam);
      let s = polygon(hull, fill, C.outline, 2 * o);
      // The face turned to the camera: warm for the palm, the limb colour with a knuckle line for the back.
      if (Math.abs(facing) > 0.12) {
        const face = (facing > 0 ? hand.palmFace : hand.backFace).map(S);
        s += polygon(face, facing > 0 ? C.palm : fill, C.outline, o * 0.8);
        if (facing < 0) s += line(S(hand.knuckles[0]), S(hand.knuckles[1]), 0.7, C.outline);
      }
      const thumb = capsules([[S(hand.thumb[0]), S(hand.thumb[1]), 2.6]], [], facing > 0.12 ? C.palm : fill);
      const handDepth = depth(hand.centre);
      const thumbDepth = depth(hand.thumb[1]);
      // Thumb on the far side of the hand: drawn first, so the hand covers it.
      // A gripping hand wraps the bar or handle, so it goes over held props that cross it (HAND_BIAS).
      push(handDepth + HAND_BIAS + (thumbDepth < handDepth ? 0.4 : 0), thumbDepth < handDepth ? thumb + s : s + thumb);
    }
  }
  for (const side of ['R', 'L'] as const) {
    const hp = J[`hip${side}`];
    const kn = J[`knee${side}`];
    const an = J[`ankle${side}`];
    const to = J[`toe${side}`];
    // Heel: behind the ankle on the sole side of the foot.
    const f = norm3(sub3(to, an));
    const sole = norm3(reject3(sub3(an, kn), f));
    const heel = madd3(madd3(an, f, -3.5), sole, 4.5);
    const d = meanDepth([hp, kn, an, to]);
    if (roles) {
      const fr = limbFrames(J, undefined, side);
      push(
        d + LIMB_BIAS,
        muscleLimb(
          [
            { a: hp, b: kn, w: W.thigh, seg: 'thigh' },
            { a: kn, b: an, w: W.shank, seg: 'shank' },
            { a: heel, b: an, w: W.foot + 1 },
            { a: heel, b: to, w: W.foot },
          ],
          fr,
          [hp, kn, an, to],
        ),
      );
      continue;
    }
    push(
      d + LIMB_BIAS,
      capsules(
        [
          [S(hp), S(kn), W.thigh],
          [S(kn), S(an), W.shank],
          [S(heel), S(an), W.foot + 1],
          [S(heel), S(to), W.foot],
        ],
        [],
        shadeOf([hp, kn, an, to]),
      ),
    );
  }

  // ---- torso: elliptical cross-sections along the spine, hull of each neighbouring pair ----
  {
    const sections = torsoSections(J);
    const rings = sections.map(([c, u, leftRef, a, b]) => {
      const l = norm3(reject3(leftRef, u));
      const fwd = cross3(l, u);
      return ring3(c, l, fwd, a, b, 14).map(S);
    });
    const polys: Vec[][] = [];
    for (let i = 0; i < rings.length - 1; i++) {
      const pts = [...rings[i], ...rings[i + 1]];
      polys.push(hullIndices(pts).map((k) => pts[k]));
    }
    const o = W.outline;
    let s = '';
    for (const p of polys) s += polygon(p, C.outline, C.outline, 2 * o);
    for (const p of polys) s += `<polygon points="${p.map(pt).join(' ')}" fill="${roles ? MUSCLE_BASE.near : C.torso}"/>`;
    if (roles) for (const side of ['R', 'L'] as const) s += patchSvg(torsoPatches(sections, toCam, side, showMuscle));
    push(meanDepth(sections.map((x) => x[0])), `<g>${s}</g>`);
  }

  // ---- head ------------------------------------------------------------------------------
  {
    const a = norm3(sub3(J.head, J.neck));
    const l = norm3(reject3(sub3(J.shoulderL, J.shoulderR), a));
    const fwd = cross3(l, a);
    let s = capsules([[S(J.neck), S(J.head), W.neck]], [[S(J.head), W.headRadius]], roles ? MUSCLE_BASE.near : C.near);
    for (const sgn of [-1, 1]) {
      const off = madd3(madd3(mul3(fwd, 6.3), a, 2), l, sgn * 3.2);
      if (dot3(off, toCam) > 0.5) s += circle(S(madd3(J.head, off, 1)), 1.7, C.outline);
    }
    push(depth(J.head) + HEAD_BIAS, s);
  }

  // ---- props --------------------------------------------------------------------------------
  /** A straight tube cut into pieces. */
  const tube = (a: V3, b: V3, width: number, color: string, bias: number, piece = PIECE) => {
    const n = Math.max(1, Math.ceil(dist3(a, b) / piece));
    for (let i = 0; i < n; i++) {
      const p0 = lerp3(a, b, i / n);
      const p1 = lerp3(a, b, (i + 1) / n);
      push(depth(mid3(p0, p1)) + bias, line(S(p0), S(p1), width, color));
    }
  };
  /** A cylinder (plate, roller, wheel): hull of its two end rings, plus the visible end face and hub. */
  const cylinder = (c: V3, axis: V3, r: number, halfLen: number, fill: string, stroke: string, strokeW: number, hub: number, bias: number, xray = false) => {
    const u = anyPerp3(axis);
    const v = cross3(axis, u);
    const e0 = madd3(c, axis, -halfLen);
    const e1 = madd3(c, axis, halfLen);
    const pts = [...ring3(e0, u, v, r, r), ...ring3(e1, u, v, r, r)].map(S);
    let s = polygon(
      hullIndices(pts).map((k) => pts[k]),
      fill,
      stroke,
      strokeW,
    );
    const facing = dot3(axis, toCam);
    if (Math.abs(facing) > 0.08) {
      const cap = facing > 0 ? e1 : e0;
      s += `<polygon points="${ring3(cap, u, v, r, r).map(S).map(pt).join(' ')}" fill="none" stroke="${stroke}" stroke-width="${fmt(strokeW * 0.7)}" stroke-linejoin="round"/>`;
      if (hub > 0) s += `<polygon points="${ring3(cap, u, v, hub, hub, 10).map(S).map(pt).join(' ')}" fill="${C.metal}"/>`;
    }
    // Plates far in front of the body would hide it: see-through, so the lifter stays readable.
    if (xray && depth(c) - centre > XRAY_DEPTH) s = `<g opacity="0.45">${s}</g>`;
    push(depth(c) + bias, s);
  };
  /**
   * A box along `dir` (length L from c0), `w` / `n` its cross axes with half sizes. Long boxes are cut into
   * pieces; visible faces are shaded by the light, visible edges drawn, cut faces left out so pieces join seamlessly.
   */
  const box = (c0: V3, dir: V3, L: number, w: V3, hw: number, n: V3, hn: number, fill: string, top: string, edge: string, bias: number, decor?: (corners: V3[][], vis: boolean[]) => string) => {
    if (L < 1e-6) return;
    const k = Math.max(1, Math.ceil(L / PIECE));
    const ringCorners = (s: number): V3[] =>
      (
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ] as const
      ).map(([a, b]) => madd3(madd3(madd3(c0, dir, s), w, a * hw), n, b * hn));
    const faceNormals: V3[] = [madd3([0, 0, 0], n, -1), w, n, madd3([0, 0, 0], w, -1)];
    const visLong = faceNormals.map((fn) => dot3(fn, toCam) > 0.01);
    const visStart = dot3(dir, toCam) < -0.01;
    const visEnd = dot3(dir, toCam) > 0.01;
    const faceFill = (fn: V3) => mixColor(fill, top, Math.max(0, dot3(fn, LIGHT)));
    for (let i = 0; i < k; i++) {
      const first = i === 0;
      const last = i === k - 1;
      const s0 = (L * i) / k - (first ? 0 : 0.3);
      const s1 = (L * (i + 1)) / k + (last ? 0 : 0.3);
      const r0 = ringCorners(s0);
      const r1 = ringCorners(s1);
      let s = '';
      for (let f = 0; f < 4; f++) {
        if (!visLong[f]) continue;
        const q = [r0[f], r0[(f + 1) % 4], r1[(f + 1) % 4], r1[f]].map(S);
        const col = faceFill(faceNormals[f]);
        s += polygon(q, col, col, 0.5);
      }
      if (first && visStart) {
        const col = faceFill(madd3([0, 0, 0], dir, -1));
        s += polygon(r0.map(S), col, col, 0.5);
      }
      if (last && visEnd) {
        const col = faceFill(dir);
        s += polygon(r1.map(S), col, col, 0.5);
      }
      if (decor) s += decor([r0, r1], visLong);
      // Long edges: corner f sits between faces f-1 and f.
      for (let f = 0; f < 4; f++) {
        if (visLong[f] || visLong[(f + 3) % 4]) s += line(S(r0[f]), S(r1[f]), 1.1, edge);
      }
      // End edges: edge f of an end ring borders long face f.
      for (const [isEnd, vis, r] of [
        [first, visStart, r0],
        [last, visEnd, r1],
      ] as const) {
        if (!isEnd) continue;
        for (let f = 0; f < 4; f++) if (vis || visLong[f]) s += line(S(r[f]), S(r[(f + 1) % 4]), 1.1, edge);
      }
      push(depth(madd3(c0, dir, (s0 + s1) / 2)) + bias, s);
    }
  };

  const drawProp = (prop: Prop) => {
    const ax = (a: V3 | undefined, d: V3 = [1, 0, 0]) => norm3(a ?? d);
    switch (prop.type) {
      case 'pad': {
        const a = R(prop.from);
        const b = R(prop.to);
        const L = dist3(a, b);
        if (L < 1e-6) return;
        const dir = norm3(sub3(b, a));
        let wAxis: V3 = prop.widthAxis ?? (Math.abs(dir[0]) > 0.9 ? [0, 0, 1] : [1, 0, 0]);
        if (len3(reject3(norm3(wAxis), dir)) < 1e-3) wAxis = anyPerp3(dir);
        const w = norm3(reject3(norm3(wAxis), dir));
        const n = cross3(dir, w);
        box(a, dir, L, w, (prop.width ?? 28) / 2, n, (prop.thickness ?? 9) / 2, C.pad, C.padTop, C.padEdge, SUPPORT_BIAS);
        return;
      }
      case 'frame':
        tube(R(prop.from), R(prop.to), prop.width ?? 3, C.metalDark, SUPPORT_BIAS);
        return;
      case 'box':
      case 'stack': {
        const at = R(prop.at);
        const size: V3 = prop.type === 'box' ? prop.size : [24, prop.h ?? 40, 12];
        const alongX = size[0] >= size[2];
        const dir: V3 = alongX ? [1, 0, 0] : [0, 0, 1];
        const w: V3 = alongX ? [0, 0, 1] : [1, 0, 0];
        const L = alongX ? size[0] : size[2];
        const c0 = madd3(madd3(at, dir, -L / 2), [0, 1, 0], size[1] / 2);
        const stackLines =
          prop.type === 'stack'
            ? (rings: V3[][], vis: boolean[]) => {
                // Plate lines across the visible vertical faces (faces 1 and 3 are ±w; the ends are drawn as faces too).
                let s = '';
                for (let y = 4; y < size[1] - 1; y += 4) {
                  for (const f of [1, 3]) {
                    if (!vis[f]) continue;
                    const a = rings[0][f];
                    const b = rings[1][f];
                    const ys = y - size[1] / 2;
                    const lift = (p: V3): V3 => [p[0], at[1] + size[1] / 2 + ys, p[2]];
                    s += line(S(lift(a)), S(lift(b)), 0.7, C.padEdge);
                  }
                }
                return s;
              }
            : undefined;
        box(c0, dir, L, w, (alongX ? size[2] : size[0]) / 2, [0, 1, 0], size[1] / 2, prop.type === 'box' ? C.pad : C.plate, prop.type === 'box' ? C.padTop : C.plate, C.padEdge, SUPPORT_BIAS, stackLines);
        return;
      }
      case 'barbell': {
        const c = R(prop.at);
        const a = ax(prop.axis);
        const half = (prop.length ?? 200) / 2;
        tube(madd3(c, a, -half), madd3(c, a, half), 2.6, C.metal, HELD_BIAS);
        if ((prop.plates ?? 'large') !== 'none') {
          const r = plateRadius(prop.plates);
          for (const sgn of [-1, 1]) {
            cylinder(madd3(c, a, sgn * (half - 16)), a, r, 2.8, C.plate, C.metal, 1.4, 3, 0, true);
            cylinder(madd3(c, a, sgn * (half - 21.5)), a, 3.4, 1, C.metal, C.metalDark, 0.8, 0, 0, true);
          }
        }
        return;
      }
      case 'trapbar': {
        const c = R(prop.at);
        const yaw = prop.yaw ?? 0;
        const L = (p: V3) => trapLocal(c, yaw, p);
        for (let i = 0; i < 6; i++) tube(L(TRAP_HEX[i]), L(TRAP_HEX[(i + 1) % 6]), 3, C.metal, 0);
        for (const s of [-1, 1]) {
          tube(L([s * 31, 0, -20.7]), L([s * 31, 0, 20.7]), 3.2, C.metal, HELD_BIAS);
          tube(L([s * 44, 0, 0]), L([s * 86, 0, 0]), 3.6, C.metal, 0);
          if ((prop.plates ?? 'large') !== 'none') {
            const ax3 = norm3(sub3(L([1, 0, 0]), L([0, 0, 0])));
            cylinder(L([s * 62, 0, 0]), ax3, plateRadius(prop.plates), 2.8, C.plate, C.metal, 1.4, 3, 0, true);
          }
        }
        return;
      }
      case 'dumbbell': {
        const c = R(prop.at);
        const a = ax(prop.axis);
        const u = anyPerp3(a);
        const v = cross3(a, u);
        // Handle and both heads as one part, far head first.
        const head = (sgn: number) => {
          const hc = madd3(c, a, sgn * 8.5);
          const pts = [...ring3(madd3(hc, a, -2.4), u, v, 8, 8, 14), ...ring3(madd3(hc, a, 2.4), u, v, 8, 8, 14)].map(S);
          let h = polygon(
            hullIndices(pts).map((k) => pts[k]),
            C.plate,
            C.metal,
            1.3,
          );
          if (sgn * dot3(a, toCam) > 0.08) h += `<polygon points="${ring3(madd3(hc, a, sgn * 2.4), u, v, 2.2, 2.2, 8).map(S).map(pt).join(' ')}" fill="${C.metal}"/>`;
          return h;
        };
        const nearSgn = dot3(a, toCam) >= 0 ? 1 : -1;
        const s = head(-nearSgn) + line(S(madd3(c, a, -6)), S(madd3(c, a, 6)), 2.6, C.metal) + head(nearSgn);
        push(depth(c) + HELD_BIAS, s);
        return;
      }
      case 'kettlebell': {
        const h = R(prop.at);
        const d = ax(prop.down, [0, -1, 0]);
        const g = norm3(len3(reject3([1, 0, 0], d)) > 0.2 ? reject3([1, 0, 0], d) : reject3([0, 0, 1], d));
        const ball = madd3(h, d, 12);
        const hc = madd3(h, d, 6);
        const loop: Vec[] = [];
        for (let i = 0; i <= 12; i++) {
          const t = (i / 12) * Math.PI;
          loop.push(S(madd3(madd3(hc, g, 6 * Math.cos(t)), d, -5 * Math.sin(t))));
        }
        const handle =
          `<polyline points="${loop.map(pt).join(' ')}" fill="none" stroke="${C.outline}" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>` +
          `<polyline points="${loop.map(pt).join(' ')}" fill="none" stroke="${C.metalDark}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
        const bell = circle(S(ball), 9.5, C.plate, ` stroke="${C.metal}" stroke-width="1.4"`);
        push(depth(ball) + HELD_BIAS, depth(hc) > depth(ball) ? bell + handle : handle + bell);
        return;
      }
      case 'plates':
        cylinder(R(prop.at), ax(prop.axis), plateRadius(prop.plates), 4, C.plate, C.metal, 1.4, 3, 0, true);
        return;
      case 'wheel': {
        const c = R(prop.at);
        const a = ax(prop.axis);
        tube(madd3(c, a, -17), madd3(c, a, 17), 2.8, C.metal, HELD_BIAS, 8);
        cylinder(c, a, 9.5, 3, C.plate, C.metal, 1.4, 2.5, 0);
        return;
      }
      case 'cable': {
        const a = R(prop.from);
        const b = R(prop.to);
        tube(a, b, 1.1, C.cable, 0, 30);
        push(depth(b), circle(S(b), 3.4, C.metalDark, ` stroke="${C.metal}" stroke-width="1"`));
        if ((prop.handle ?? 'single') !== 'none') push(depth(a) + HELD_BIAS, circle(S(a), 2.2, C.metalDark, ` stroke="${C.metal}" stroke-width="0.8"`));
        return;
      }
      case 'roller': {
        const c = R(prop.at);
        cylinder(c, ax(prop.axis), prop.r ?? 6, (prop.length ?? 26) / 2, C.pad, C.padEdge, 1.2, 0, 0);
        return;
      }
      case 'bar': {
        const c = R(prop.at);
        const a = ax(prop.axis);
        const half = (prop.length ?? 120) / 2;
        tube(madd3(c, a, -half), madd3(c, a, half), 3.2, C.metal, 0);
        return;
      }
    }
  };
  for (const p of pose.props) drawProp(p);

  // ---- floor ------------------------------------------------------------------------------
  const out: string[] = [];
  if (pose.floor) {
    if (Math.abs(cam.pitch) < 6) {
      // Seen level: a line across the whole frame, as before.
      const y = -project(pr.basis, [0, 0, 0])[1];
      out.push(line([vb[0], y], [vb[0] + vb[2], y], 1.6, C.floor, ' stroke-linecap="butt"'));
    } else if (cam.pitch > 0) {
      let x0 = Infinity;
      let x1 = -Infinity;
      let z0 = Infinity;
      let z1 = -Infinity;
      const pts: V3[] = [...Object.values(J), ...pose.props.flatMap((p) => propSamples(p, J).filter((s) => !s.long).map((s) => s.p))];
      for (const p of pts) {
        x0 = Math.min(x0, p[0]);
        x1 = Math.max(x1, p[0]);
        z0 = Math.min(z0, p[2]);
        z1 = Math.max(z1, p[2]);
      }
      const m = 22;
      const quad = ([[x0 - m, z0 - m], [x1 + m, z0 - m], [x1 + m, z1 + m], [x0 - m, z1 + m]] as const).map(([x, z]) => S([x, 0, z]));
      out.push(polygon(quad, C.floor, C.floor, 1.6, ' fill-opacity="0.16" stroke-opacity="0.9"'));
    }
  }

  parts.sort((a, b) => a.d - b.d || a.i - b.i);
  for (const p of parts) out.push(p.s);

  // ---- marks (default camera only) and rings ---------------------------------------------------
  const SR = (ref: PointRef) => S(R(ref));
  const drawMark = (m: Mark): string => {
    switch (m.type) {
      case 'arrow': {
        const a = SR(m.from);
        const b = SR(m.to);
        const d = norm(sub(b, a));
        const n = perp(d);
        const base = sub(b, scale(d, 5.5));
        return line(a, sub(b, scale(d, 3)), 1.9, C.mark) + polygon([b, add(base, scale(n, 3)), sub(base, scale(n, 3))], C.mark, C.mark, 0.8);
      }
      case 'line':
        return line(SR(m.from), SR(m.to), 1.4, C.mark, m.dashed ? ' stroke-dasharray="4 3" opacity="0.85"' : ' opacity="0.85"');
      case 'angle': {
        const v = SR(m.at);
        const a = norm(sub(SR(m.a), v));
        const b = norm(sub(SR(m.b), v));
        const r = 13;
        const ta = Math.atan2(a[1], a[0]);
        const delta = angleDelta(ta, Math.atan2(b[1], b[0]));
        const p1 = add(v, scale(a, r));
        const p2 = add(v, scale(b, r));
        let s = `<path d="M${pt(p1)} A${r},${r} 0 0 ${delta > 0 ? 1 : 0} ${pt(p2)}" fill="none" stroke="${C.mark}" stroke-width="1.4"/>`;
        if (m.label) {
          const bis = norm(add(a, b));
          const lp = add(v, scale(bis, 22));
          s += `<text x="${fmt(lp[0])}" y="${fmt(lp[1] + 2.4)}" font-size="7" font-weight="700" font-family="system-ui, sans-serif" text-anchor="middle" fill="${C.mark}" stroke="${C.outline}" stroke-width="2.4" paint-order="stroke">${esc(m.label)}</text>`;
        }
        return s;
      }
      case 'label': {
        const p = SR(m.at);
        return `<text x="${fmt(p[0])}" y="${fmt(p[1])}" font-size="7" font-weight="700" font-family="system-ui, sans-serif" text-anchor="${m.anchor ?? 'middle'}" fill="${C.mark}" stroke="${C.outline}" stroke-width="2.4" paint-order="stroke">${esc(m.text)}</text>`;
      }
    }
  };
  if (showMarks) for (const m of pose.marks) out.push(drawMark(m));

  for (const ring of opts.rings ?? []) {
    // A wrist ring circles the whole hand, untinted, so the bend of the wrist stays in plain sight inside it.
    const wrist = ring.at === 'wristR' || ring.at === 'wristL';
    const side = ring.at === 'wristL' ? 'L' : 'R';
    const c = wrist ? S(mid3(J[`wrist${side}`], J[`hand${side}`])) : S(J[ring.at]);
    const rr = wrist ? 12.5 : 10.5;
    const color = ring.kind === 'wrong' ? C.wrong : C.right;
    const badge: Vec = [c[0] + rr * 0.86, c[1] - rr * 0.86];
    let s = circle(c, rr, color, ` fill-opacity="${wrist ? 0 : 0.14}" stroke="${color}" stroke-width="${wrist ? 2.2 : 2.6}"`);
    s += circle(badge, 5.2, color, ` stroke="${C.outline}" stroke-width="1.2"`);
    if (ring.kind === 'wrong') {
      s += line(add(badge, [-2.2, -2.2]), add(badge, [2.2, 2.2]), 1.7, C.outline) + line(add(badge, [-2.2, 2.2]), add(badge, [2.2, -2.2]), 1.7, C.outline);
    } else {
      s += `<polyline points="${pt(add(badge, [-2.5, 0]))} ${pt(add(badge, [-0.6, 2]))} ${pt(add(badge, [2.7, -2.3]))}" fill="none" stroke="${C.outline}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    out.push(s);
  }

  const title = opts.title ? `<title>${esc(opts.title)}</title>` : '';
  const aria = opts.title ? ` role="img" aria-label="${esc(opts.title)}"` : ' aria-hidden="true"';
  const cls = opts.className ? ` class="${esc(opts.className)}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.map(fmt).join(' ')}"${aria}${cls}>${title}${roles ? muscleDefs() : ''}${out.join('')}</svg>`;
}

