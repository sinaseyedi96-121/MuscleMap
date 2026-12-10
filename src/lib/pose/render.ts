import type { PoseJoint } from '../../schema/constants';
import type { Mark, PointRef, Pose, Prop } from '../../schema/pose';
import { add, angleDelta, closedSplinePath, fmt, norm, perp, scale, sub } from './geometry';
import { normalizePose, plateRadius, poseBounds, resolvePoint, type Bounds, type NormalizedPose } from './normalize';
import type { Vec } from './skeleton';
import { LIMB_WIDTH as W, POSE_COLORS as C } from './style';

export interface Ring {
  at: PoseJoint;
  kind: 'wrong' | 'right';
}

export interface RenderOptions {
  /** Shared bounds (pose coordinates) so paired figures and animation frames line up. */
  bounds?: Bounds;
  /** Circles around joints at risk (mistake figures). */
  rings?: Ring[];
  /** Accessible name of the figure. */
  title?: string;
  padding?: number;
  className?: string;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pt = (p: Vec) => `${fmt(p[0])},${fmt(p[1])}`;

function line(a: Vec, b: Vec, width: number, color: string, extra = ''): string {
  return `<line x1="${fmt(a[0])}" y1="${fmt(a[1])}" x2="${fmt(b[0])}" y2="${fmt(b[1])}" stroke="${color}" stroke-width="${fmt(width)}" stroke-linecap="round"${extra}/>`;
}
function circle(c: Vec, r: number, fill: string, extra = ''): string {
  return `<circle cx="${fmt(c[0])}" cy="${fmt(c[1])}" r="${fmt(r)}" fill="${fill}"${extra}/>`;
}
function polygon(points: Vec[], fill: string, stroke: string, strokeWidth: number): string {
  return `<polygon points="${points.map(pt).join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${fmt(strokeWidth)}" stroke-linejoin="round"/>`;
}

type Seg = [Vec, Vec, number];
type Dot = [Vec, number];

/** A group of capsules drawn outline-first so the whole limb reads as one shape. */
function capsules(segs: Seg[], dots: Dot[], fill: string): string {
  const o = W.outline;
  let s = '';
  for (const [a, b, w] of segs) s += line(a, b, w + 2 * o, C.outline);
  for (const [c, r] of dots) s += circle(c, r + o, C.outline);
  for (const [a, b, w] of segs) s += line(a, b, w, fill);
  for (const [c, r] of dots) s += circle(c, r, fill);
  return `<g>${s}</g>`;
}

/**
 * Renders a pose as a self-contained SVG string (no ids, no styles, no scripts), so it can be
 * inlined many times on one page. Same input → same output.
 */
export function renderPoseSvg(input: Pose | NormalizedPose, opts: RenderOptions = {}): string {
  const pose = normalizePose(input);
  const mirror = pose.facing === 'left' ? -1 : 1;
  /** Pose coordinates (y up) → SVG coordinates (y down), mirrored when facing left. */
  const T = (p: Vec): Vec => [p[0] * mirror, -p[1]];
  const J = pose.joints;
  const S = (j: PoseJoint): Vec => T(J[j]);
  const R = (ref: PointRef): Vec => T(resolvePoint(ref, J));
  /** Offset in pose space (dx right, dy up) applied to an SVG point. */
  const off = (p: Vec, dx: number, dy: number): Vec => [p[0] + dx * mirror, p[1] - dy];

  const bounds = opts.bounds ?? poseBounds(pose);
  const padding = opts.padding ?? 6;
  const vb = [bounds.minX - padding, -bounds.maxY - padding, bounds.maxX - bounds.minX + 2 * padding, bounds.maxY - bounds.minY + 2 * padding];

  // ---- body pieces -------------------------------------------------------------------
  const arm = (side: 'R' | 'L'): string => {
    const sh = S(`shoulder${side}`);
    const el = S(`elbow${side}`);
    const wr = S(`wrist${side}`);
    const hd = S(`hand${side}`);
    const fill = pose.view === 'side' && side === 'L' ? C.far : C.near;
    return capsules(
      [
        [sh, el, W.upperArm],
        [el, wr, W.forearm],
        [wr, hd, W.hand],
      ],
      [],
      fill,
    );
  };
  const leg = (side: 'R' | 'L'): string => {
    const hp = S(`hip${side}`);
    const kn = S(`knee${side}`);
    const an = S(`ankle${side}`);
    const to = S(`toe${side}`);
    const fill = pose.view === 'side' && side === 'L' ? C.far : C.near;
    const segs: Seg[] = [
      [hp, kn, W.thigh],
      [kn, an, W.shank],
    ];
    if (pose.view === 'side') {
      // Heel sits behind the ankle on the sole side of the foot (computed in pose space, y up).
      const a = J[`ankle${side}`];
      const f = norm(sub(J[`toe${side}`], a));
      const sole: Vec = [f[1], -f[0]];
      const heel = T(add(add(a, scale(f, -3.5)), scale(sole, 4.5)));
      segs.push([heel, an, W.foot + 1], [heel, to, W.foot]);
    } else {
      segs.push([an, to, W.foot + 1]);
    }
    return capsules(segs, [], fill);
  };
  const torsoSide = (): string => {
    const pts = [S('neck'), S('thorax'), S('lumbar'), S('pelvis')];
    const hw = [9.5, 14, 12, 13];
    const tang = pts.map((_, i) => norm(sub(pts[Math.min(i + 1, 3)], pts[Math.max(i - 1, 0)])));
    const left = pts.map((p, i) => add(p, scale(perp(tang[i]), hw[i])));
    const right = pts.map((p, i) => add(p, scale(perp(tang[i]), -hw[i])));
    const top = add(pts[0], scale(tang[0], -5));
    const bottom = add(pts[3], scale(tang[3], 7));
    const d = closedSplinePath([top, ...left, bottom, ...right.reverse()]);
    return `<path d="${d}" fill="${C.torso}" stroke="${C.outline}" stroke-width="${W.outline}" stroke-linejoin="round"/>`;
  };
  const torsoFront = (): string => {
    const neck = S('neck');
    const pe = S('pelvis');
    const u = norm(sub(neck, pe));
    const vR = norm(sub(S('shoulderR'), S('shoulderL')));
    const P = (base: Vec, side: 1 | -1, lateral: number, along: number): Vec => add(base, add(scale(vR, side * lateral), scale(u, along)));
    const sideOf = (s: 1 | -1): Vec[] => {
      const sh = S(s === 1 ? 'shoulderR' : 'shoulderL');
      const hp = S(s === 1 ? 'hipR' : 'hipL');
      return [P(neck, s, 6, 1), P(sh, s, 3, 4), P(sh, s, 5.5, -4), P(S('thorax'), s, 14.5, -3), P(S('lumbar'), s, 12.5, 0), P(hp, s, 6.5, 4), P(hp, s, 7.5, -5)];
    };
    const crotch = add(pe, scale(u, -10));
    const d = closedSplinePath([...sideOf(1), crotch, ...sideOf(-1).reverse()]);
    return `<path d="${d}" fill="${C.torso}" stroke="${C.outline}" stroke-width="${W.outline}" stroke-linejoin="round"/>`;
  };
  const head = (): string => {
    const h = S('head');
    const n = S('neck');
    let s = capsules([[n, h, W.neck]], [[h, W.headRadius]], C.near);
    if (pose.view === 'side') {
      // Eye dot on the face side: perpendicular to the neck→head axis, toward +x in pose space.
      const a = norm(sub(J.head, J.neck));
      const f: Vec = [a[1], -a[0]];
      s += circle(T(add(add(J.head, scale(f, 6.3)), scale(a, 2))), 1.7, C.outline);
    }
    return s;
  };

  // ---- props --------------------------------------------------------------------------
  const drawProp = (prop: Prop): string => {
    switch (prop.type) {
      case 'pad': {
        const a = R(prop.from);
        const b = R(prop.to);
        const n = scale(perp(norm(sub(b, a))), (prop.thickness ?? 9) / 2);
        return polygon([add(a, n), add(b, n), sub(b, n), sub(a, n)], C.pad, C.padEdge, 1.3);
      }
      case 'frame':
        return line(R(prop.from), R(prop.to), prop.width ?? 3, C.metalDark);
      case 'box':
      case 'stack': {
        const at = resolvePoint(prop.at, J);
        const w = prop.type === 'box' ? prop.w : 16;
        const h = prop.type === 'box' ? prop.h : (prop.h ?? 40);
        const corners: Vec[] = [at, [at[0] + w, at[1]], [at[0] + w, at[1] + h], [at[0], at[1] + h]].map((p) => T(p as Vec));
        let s = polygon(corners, prop.type === 'box' ? C.pad : C.plate, C.padEdge, 1.2);
        if (prop.type === 'stack') {
          for (let y = 4; y < h; y += 4) s += line(T([at[0] + 1.5, at[1] + y]), T([at[0] + w - 1.5, at[1] + y]), 0.7, C.padEdge);
        }
        return s;
      }
      case 'barbell': {
        const c = R(prop.at);
        const r = plateRadius(prop.plates);
        if (pose.view === 'side') {
          if (prop.plates === 'none') return circle(c, 2.6, C.metal);
          return circle(c, r, C.plate, ` stroke="${C.metal}" stroke-width="1.6"`) + circle(c, 3, C.metal);
        }
        const half = (prop.length ?? 200) / 2;
        const ang = (((prop.angle ?? 0) * Math.PI) / 180) * mirror;
        const dir: Vec = [Math.cos(ang), -Math.sin(ang)];
        const along = (k: number): Vec => add(c, scale(dir, k));
        let s = line(along(-half), along(half), 2.6, C.metal);
        if (prop.plates !== 'none') {
          for (const sgn of [-1, 1]) {
            const pc = along(sgn * (half - 16));
            const n = scale(perp(dir), r);
            const t = scale(dir, 2.6);
            s += polygon([add(add(pc, n), t), add(sub(pc, n), t), sub(sub(pc, n), t), sub(add(pc, n), t)], C.plate, C.metal, 1.3);
            s += line(along(sgn * (half - 22)), along(sgn * (half - 20.5)), 6, C.metal);
          }
        }
        return s;
      }
      case 'dumbbell': {
        const c = R(prop.at);
        if ((prop.orientation ?? 'end') === 'end') return circle(c, 8.5, C.plate, ` stroke="${C.metal}" stroke-width="1.4"`) + circle(c, 2.2, C.metal);
        const ang = (((prop.angle ?? 0) * Math.PI) / 180) * mirror;
        const dir: Vec = [Math.cos(ang), -Math.sin(ang)];
        let s = line(add(c, scale(dir, -9)), add(c, scale(dir, 9)), 2.6, C.metal);
        for (const sgn of [-1, 1]) {
          const pc = add(c, scale(dir, sgn * 8.5));
          const n = scale(perp(dir), 8);
          const t = scale(dir, 2.4);
          s += polygon([add(add(pc, n), t), add(sub(pc, n), t), sub(sub(pc, n), t), sub(add(pc, n), t)], C.plate, C.metal, 1.2);
        }
        return s;
      }
      case 'cable': {
        const a = R(prop.from);
        const b = R(prop.to);
        let s = line(a, b, 1.1, C.cable) + circle(b, 3.4, C.metalDark, ` stroke="${C.metal}" stroke-width="1"`);
        if ((prop.handle ?? 'single') !== 'none') s += circle(a, 2.2, C.metalDark, ` stroke="${C.metal}" stroke-width="0.8"`);
        return s;
      }
      case 'roller':
        return circle(R(prop.at), prop.r ?? 6, C.pad, ` stroke="${C.padEdge}" stroke-width="1.2"`);
      case 'bar':
        return circle(R(prop.at), 2.4, C.metal);
    }
  };
  /**
   * Layering: "back" props sit behind the body. Front props sit in front of the body; barbells,
   * dumbbells and rollers are drawn just under the near arm so the hands and wrists stay visible.
   */
  const isFront = (p: Prop) => (p.layer ? p.layer === 'front' : ['barbell', 'dumbbell', 'cable', 'roller'].includes(p.type));
  const underArm = (p: Prop) => isFront(p) && ['barbell', 'dumbbell', 'roller'].includes(p.type);

  // ---- marks --------------------------------------------------------------------------
  const drawMark = (m: Mark): string => {
    switch (m.type) {
      case 'arrow': {
        const a = R(m.from);
        const b = R(m.to);
        const d = norm(sub(b, a));
        const n = perp(d);
        const tip = b;
        const base = sub(b, scale(d, 5.5));
        return (
          line(a, sub(b, scale(d, 3)), 1.9, C.mark) +
          polygon([tip, add(base, scale(n, 3)), sub(base, scale(n, 3))], C.mark, C.mark, 0.8)
        );
      }
      case 'line':
        return line(R(m.from), R(m.to), 1.4, C.mark, m.dashed ? ' stroke-dasharray="4 3" opacity="0.85"' : ' opacity="0.85"');
      case 'angle': {
        const v = R(m.at);
        const a = norm(sub(R(m.a), v));
        const b = norm(sub(R(m.b), v));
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
        const p = R(m.at);
        return `<text x="${fmt(p[0])}" y="${fmt(p[1])}" font-size="7" font-weight="700" font-family="system-ui, sans-serif" text-anchor="${m.anchor ?? 'middle'}" fill="${C.mark}" stroke="${C.outline}" stroke-width="2.4" paint-order="stroke">${esc(m.text)}</text>`;
      }
    }
  };

  const drawRing = (ring: Ring): string => {
    const c = S(ring.at);
    const color = ring.kind === 'wrong' ? C.wrong : C.right;
    const badge = off(c, 9, 9);
    let s = circle(c, 10.5, color, ` fill-opacity="0.14" stroke="${color}" stroke-width="2.6"`);
    s += circle(badge, 5.2, color, ` stroke="${C.outline}" stroke-width="1.2"`);
    if (ring.kind === 'wrong') {
      s += line(add(badge, [-2.2, -2.2]), add(badge, [2.2, 2.2]), 1.7, C.outline) + line(add(badge, [-2.2, 2.2]), add(badge, [2.2, -2.2]), 1.7, C.outline);
    } else {
      s += `<polyline points="${pt(add(badge, [-2.5, 0]))} ${pt(add(badge, [-0.6, 2]))} ${pt(add(badge, [2.7, -2.3]))}" fill="none" stroke="${C.outline}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    return s;
  };

  // ---- assemble -----------------------------------------------------------------------
  const out: string[] = [];
  if (pose.floor) out.push(line([vb[0], 0], [vb[0] + vb[2], 0], 1.6, C.floor, ' stroke-linecap="butt"'));
  for (const p of pose.props) if (!isFront(p)) out.push(drawProp(p));
  if (pose.view === 'side') {
    out.push(leg('L'), arm('L'), torsoSide(), head(), leg('R'));
    for (const p of pose.props) if (underArm(p)) out.push(drawProp(p));
    out.push(arm('R'));
  } else {
    out.push(torsoFront(), head(), leg('R'), leg('L'));
    for (const p of pose.props) if (underArm(p)) out.push(drawProp(p));
    out.push(arm('R'), arm('L'));
  }
  for (const p of pose.props) if (isFront(p) && !underArm(p)) out.push(drawProp(p));
  for (const m of pose.marks) out.push(drawMark(m));
  for (const r of opts.rings ?? []) out.push(drawRing(r));

  const title = opts.title ? `<title>${esc(opts.title)}</title>` : '';
  const aria = opts.title ? ` role="img" aria-label="${esc(opts.title)}"` : ' aria-hidden="true"';
  const cls = opts.className ? ` class="${esc(opts.className)}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.map(fmt).join(' ')}"${aria}${cls}>${title}${out.join('')}</svg>`;
}
