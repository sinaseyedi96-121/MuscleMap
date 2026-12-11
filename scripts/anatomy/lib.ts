/**
 * Geometry helpers for the anatomy SVG generator (scripts/anatomy/build.ts).
 *
 * Shapes are built from named junction points and smooth "chains" (centripetal Catmull-Rom
 * curves through a list of points, converted to cubic Beziers). A closed outline is a loop of
 * junction names; the curve between two consecutive junctions is cut from the one chain that
 * contains both. Two muscles that border each other therefore use exactly the same curve, so a
 * layer has no gaps or overlaps along shared edges.
 */

export type Pt = [number, number];
/** Cubic Bezier segment from a to b. `line` marks straight segments (written as L). */
export interface Seg {
  a: Pt;
  c1: Pt;
  c2: Pt;
  b: Pt;
  line?: boolean;
}

const sub = (p: Pt, q: Pt): Pt => [p[0] - q[0], p[1] - q[1]];
const add = (p: Pt, q: Pt): Pt => [p[0] + q[0], p[1] + q[1]];
export const dist = (p: Pt, q: Pt) => Math.hypot(p[0] - q[0], p[1] - q[1]);
export const lerp = (p: Pt, q: Pt, t: number): Pt => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];

/** Point on a cubic Bezier segment. */
export function bezAt(s: Seg, t: number): Pt {
  const u = 1 - t;
  const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return [w[0] * s.a[0] + w[1] * s.c1[0] + w[2] * s.c2[0] + w[3] * s.b[0], w[0] * s.a[1] + w[1] * s.c1[1] + w[2] * s.c2[1] + w[3] * s.b[1]];
}

/** Split a cubic Bezier segment at t (de Casteljau); the two halves trace the same curve. */
export function bezSplit(s: Seg, t: number): [Seg, Seg] {
  const p01 = lerp(s.a, s.c1, t);
  const p12 = lerp(s.c1, s.c2, t);
  const p23 = lerp(s.c2, s.b, t);
  const p012 = lerp(p01, p12, t);
  const p123 = lerp(p12, p23, t);
  const m = lerp(p012, p123, t);
  return [
    { a: s.a, c1: p01, c2: p012, b: m, line: s.line },
    { a: m, c1: p123, c2: p23, b: s.b, line: s.line },
  ];
}

/** Smooth curve through `pts` (centripetal Catmull-Rom). Points flagged in `corners` get a sharp corner. */
export function crSegs(pts: Pt[], corners: boolean[] = [], alpha = 0.5): Seg[] {
  const n = pts.length;
  if (n < 2) throw new Error('a chain needs at least 2 points');
  const segs: Seg[] = [];
  for (let i = 0; i < n - 1; i++) {
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const startEnd = i === 0 || !!corners[i];
    const endEnd = i + 1 === n - 1 || !!corners[i + 1];
    if (startEnd && endEnd) {
      segs.push({ a: p1, c1: lerp(p1, p2, 1 / 3), c2: lerp(p1, p2, 2 / 3), b: p2, line: true });
      continue;
    }
    const p0 = startEnd ? add(p1, sub(p1, p2)) : pts[i - 1];
    const p3 = endEnd ? add(p2, sub(p2, p1)) : pts[i + 2];
    const d1 = Math.pow(dist(p0, p1), alpha) || 1e-6;
    const d2 = Math.pow(dist(p1, p2), alpha) || 1e-6;
    const d3 = Math.pow(dist(p2, p3), alpha) || 1e-6;
    const c1: Pt = [0, 1].map(
      (k) => (d1 * d1 * p2[k] - d2 * d2 * p0[k] + (2 * d1 * d1 + 3 * d1 * d2 + d2 * d2) * p1[k]) / (3 * d1 * (d1 + d2)),
    ) as Pt;
    const c2: Pt = [0, 1].map(
      (k) => (d3 * d3 * p1[k] - d2 * d2 * p3[k] + (2 * d3 * d3 + 3 * d3 * d2 + d2 * d2) * p2[k]) / (3 * d3 * (d3 + d2)),
    ) as Pt;
    segs.push({ a: p1, c1, c2, b: p2 });
  }
  return segs;
}

/**
 * Smooth closed curve through pts. A point given as [x, y, 1] is a sharp corner.
 * The curve is periodic: the first point needs no repeat at the end.
 */
export function closedSegs(raw: Array<Pt | [number, number, number]>): Seg[] {
  const n = raw.length;
  const pts = raw.map((p) => [p[0], p[1]] as Pt);
  const corner = raw.map((p) => p.length === 3 && p[2] === 1);
  // rotate so that we start at a corner when there is one (keeps crSegs' end handling correct)
  const k = corner.indexOf(true);
  if (k >= 0) {
    const order = [...Array(n).keys()].map((i) => (i + k) % n);
    const p2 = order.map((i) => pts[i]);
    const c2 = order.map((i) => corner[i]);
    return crSegs([...p2, p2[0]], [...c2, true]);
  }
  // fully smooth: pad with wrapped neighbours and drop the padding segments
  const ext = [pts[n - 1], ...pts, pts[0], pts[1]];
  return crSegs(ext).slice(1, n + 1);
}

export const revSegs = (segs: Seg[]): Seg[] =>
  segs
    .slice()
    .reverse()
    .map((s) => ({ a: s.b, c1: s.c2, c2: s.c1, b: s.a, line: s.line }));

/** Applies a point transform to every point of a path (exact for affine transforms). */
export const mapSegs = (segs: Seg[], f: (p: Pt) => Pt): Seg[] =>
  segs.map((s) => ({ a: f(s.a), c1: f(s.c1), c2: f(s.c2), b: f(s.b), line: s.line }));

export const mirrorX =
  (cx: number) =>
  (p: Pt): Pt => [2 * cx - p[0], p[1]];

// ------------------------------------------------------------------ sketch

type Spec = string | Pt | [number, number, string];
interface CP {
  xy: Pt;
  name?: string;
  corner?: boolean;
}
interface Chain {
  name: string;
  cps: CP[];
  segs: Seg[];
}

export class Sketch {
  readonly pts = new Map<string, Pt>();
  readonly chains = new Map<string, Chain>();
  constructor(readonly label: string) {}

  def(name: string, xy: Pt): void {
    const old = this.pts.get(name);
    if (old && (Math.abs(old[0] - xy[0]) > 1e-9 || Math.abs(old[1] - xy[1]) > 1e-9)) {
      throw new Error(`${this.label}: point "${name}" redefined (${old} vs ${xy})`);
    }
    this.pts.set(name, xy);
  }
  defs(o: Record<string, Pt>): void {
    for (const [k, v] of Object.entries(o)) this.def(k, v);
  }
  get(name: string): Pt {
    const p = this.pts.get(name);
    if (!p) throw new Error(`${this.label}: unknown point "${name}"`);
    return p;
  }

  /**
   * A smooth chain. Items: "name" (existing point), [x, y] (anonymous point) or [x, y, "name"]
   * (defines a named point). A trailing "!" on a name makes a sharp corner there.
   */
  chain(name: string, spec: Spec[]): void {
    if (this.chains.has(name)) throw new Error(`${this.label}: chain "${name}" defined twice`);
    const cps: CP[] = spec.map((s) => {
      if (typeof s === 'string') {
        const corner = s.endsWith('!');
        const nm = corner ? s.slice(0, -1) : s;
        return { xy: this.get(nm), name: nm, corner };
      }
      if (s.length === 3) {
        let nm = s[2];
        const corner = nm.endsWith('!');
        if (corner) nm = nm.slice(0, -1);
        // "!" alone marks an anonymous corner point
        if (!nm) return { xy: [s[0], s[1]], corner };
        this.def(nm, [s[0], s[1]]);
        return { xy: [s[0], s[1]], name: nm, corner };
      }
      return { xy: [s[0], s[1]] };
    });
    const names = cps.filter((c) => c.name).map((c) => c.name);
    if (new Set(names).size !== names.length) throw new Error(`${this.label}: chain "${name}" repeats a point`);
    this.chains.set(name, {
      name,
      cps,
      segs: crSegs(
        cps.map((c) => c.xy),
        cps.map((c) => !!c.corner),
      ),
    });
  }

  /** Copy chains (curves and their named points) from another sketch, unchanged. */
  adopt(other: Sketch, names: string[]): void {
    for (const n of names) {
      const c = other.chains.get(n);
      if (!c) throw new Error(`${this.label}: no chain "${n}" in ${other.label}`);
      if (this.chains.has(n)) throw new Error(`${this.label}: chain "${n}" defined twice`);
      for (const cp of c.cps) if (cp.name) this.def(cp.name, cp.xy);
      this.chains.set(n, { name: n, cps: c.cps.map((cp) => ({ ...cp })), segs: c.segs.map((s) => ({ ...s })) });
    }
  }

  /** Add a named junction on a chain at the curve point closest to `near`, without changing the curve. */
  split(chainName: string, name: string, near: Pt): Pt {
    const c = this.chains.get(chainName);
    if (!c) throw new Error(`${this.label}: no chain "${chainName}"`);
    let best = { i: 0, t: 0, d: Infinity };
    c.segs.forEach((sg, i) => {
      for (let k = 0; k <= 400; k++) {
        const t = k / 400;
        const p = bezAt(sg, t);
        const d = (p[0] - near[0]) ** 2 + (p[1] - near[1]) ** 2;
        if (d < best.d) best = { i, t, d };
      }
    });
    if (best.t < 0.01 || best.t > 0.99) throw new Error(`${this.label}: split "${name}" falls on a control point of "${chainName}"; move it`);
    const [s1, s2] = bezSplit(c.segs[best.i], best.t);
    const xy: Pt = [s1.b[0], s1.b[1]];
    this.def(name, xy);
    c.cps.splice(best.i + 1, 0, { xy, name });
    c.segs.splice(best.i, 1, s1, s2);
    return xy;
  }

  /** Curve from junction a to junction b (via a named chain if several contain both). */
  between(a: string, b: string, via?: string): Seg[] {
    if (via === '-') {
      const p = this.get(a);
      const q = this.get(b);
      return [{ a: p, c1: lerp(p, q, 1 / 3), c2: lerp(p, q, 2 / 3), b: q, line: true }];
    }
    const idx = (c: Chain, n: string) => c.cps.findIndex((cp) => cp.name === n);
    const cands = [...this.chains.values()].filter((c) => (!via || c.name === via) && idx(c, a) >= 0 && idx(c, b) >= 0);
    if (cands.length === 0) throw new Error(`${this.label}: no chain${via ? ` "${via}"` : ''} joins "${a}" and "${b}"`);
    if (cands.length > 1) throw new Error(`${this.label}: "${a}"-"${b}" is on several chains (${cands.map((c) => c.name)}); add @chain`);
    const c = cands[0];
    const i = idx(c, a);
    const j = idx(c, b);
    return i < j ? c.segs.slice(i, j) : revSegs(c.segs.slice(j, i));
  }

  /**
   * Path through junctions. Tokens: "B" or "B@chain" (reach B along that chain) or "B@-" (straight).
   * Closed paths return to the first token, using the first token's @chain for that last step.
   */
  path(tokens: string[], closed = true): Seg[] {
    const parsed = tokens.map((t) => {
      const [name, via] = t.split('@');
      return { name, via };
    });
    const out: Seg[] = [];
    // A closed loop may repeat its first junction at the end ("A ... A@chain") to give the closing chain.
    const explicitClose = closed && parsed.length > 2 && parsed[parsed.length - 1].name === parsed[0].name;
    if (explicitClose) closed = false;
    const steps = closed ? parsed.length : parsed.length - 1;
    for (let k = 0; k < steps; k++) {
      const from = parsed[k];
      const to = parsed[(k + 1) % parsed.length];
      try {
        out.push(...this.between(from.name, to.name, to.via));
      } catch (e) {
        throw new Error(`${(e as Error).message} (in path ${tokens.join(' ')})`);
      }
    }
    return out;
  }
}

// ------------------------------------------------------------------ output

export const fmt = (n: number): string => {
  const r = Math.round(n * 10) / 10;
  return (Object.is(r, -0) ? 0 : r).toString();
};
const fp = (p: Pt) => `${fmt(p[0])} ${fmt(p[1])}`;

export function segsToD(segs: Seg[], closed = true): string {
  if (!segs.length) return '';
  let d = `M${fp(segs[0].a)}`;
  for (const s of segs) d += s.line ? `L${fp(s.b)}` : `C${fp(s.c1)} ${fp(s.c2)} ${fp(s.b)}`;
  return closed ? `${d}Z` : d;
}

export function polyToD(pts: Pt[], closed = true): string {
  if (!pts.length) return '';
  let d = `M${fp(pts[0])}`;
  for (let i = 1; i < pts.length; i++) d += `L${fp(pts[i])}`;
  return closed ? `${d}Z` : d;
}

// ------------------------------------------------------------------ polygons

/** Polyline through the path, about one point per `step` units. */
export function sample(segs: Seg[], step = 1): Pt[] {
  const out: Pt[] = [];
  for (const s of segs) {
    const approx = dist(s.a, s.c1) + dist(s.c1, s.c2) + dist(s.c2, s.b);
    const n = s.line ? 1 : Math.max(2, Math.ceil(approx / step));
    for (let i = 0; i < n; i++) out.push(bezAt(s, i / n));
  }
  if (segs.length) out.push(segs[segs.length - 1].b);
  return out;
}

export function area(poly: Pt[]): number {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += (poly[j][0] - poly[i][0]) * (poly[j][1] + poly[i][1]);
  return a / 2;
}

function inside(p: Pt, poly: Pt[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function segDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  let t = l2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** Signed distance to the polygon edge (positive inside). */
export function signedDist(p: Pt, poly: Pt[]): number {
  let m = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) m = Math.min(m, segDist(p, poly[j], poly[i]));
  return inside(p, poly) ? m : -m;
}

/** Pole of inaccessibility: the inside point farthest from the outline (a good label spot). */
export function polylabel(poly: Pt[], precision = 0.25): Pt {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of poly) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  const size = Math.min(x1 - x0, y1 - y0);
  if (size <= 0) return [x0, y0];
  type Cell = { x: number; y: number; h: number; d: number; max: number };
  const cell = (x: number, y: number, h: number): Cell => {
    const d = signedDist([x, y], poly);
    return { x, y, h, d, max: d + h * Math.SQRT2 };
  };
  const queue: Cell[] = [];
  let h = size / 2;
  for (let x = x0; x < x1; x += size) for (let y = y0; y < y1; y += size) queue.push(cell(x + h, y + h, h));
  let best = cell((x0 + x1) / 2, (y0 + y1) / 2, 0);
  while (queue.length) {
    queue.sort((a, b) => a.max - b.max);
    const c = queue.pop()!;
    if (c.d > best.d) best = c;
    if (c.max - best.d <= precision) continue;
    h = c.h / 2;
    queue.push(cell(c.x - h, c.y - h, h), cell(c.x + h, c.y - h, h), cell(c.x - h, c.y + h, h), cell(c.x + h, c.y + h, h));
  }
  return [best.x, best.y];
}

/** Sutherland-Hodgman clip of a polygon to an axis-aligned rectangle [x0, y0, x1, y1]. */
export function clipRect(poly: Pt[], r: [number, number, number, number]): Pt[] {
  const [x0, y0, x1, y1] = r;
  const edges: Array<[(p: Pt) => boolean, (a: Pt, b: Pt) => Pt]> = [
    [(p) => p[0] >= x0, (a, b) => lerp(a, b, (x0 - a[0]) / (b[0] - a[0]))],
    [(p) => p[0] <= x1, (a, b) => lerp(a, b, (x1 - a[0]) / (b[0] - a[0]))],
    [(p) => p[1] >= y0, (a, b) => lerp(a, b, (y0 - a[1]) / (b[1] - a[1]))],
    [(p) => p[1] <= y1, (a, b) => lerp(a, b, (y1 - a[1]) / (b[1] - a[1]))],
  ];
  let out = poly;
  for (const [ins, cut] of edges) {
    if (!out.length) break;
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const cur = input[i];
      const prev = input[(i + input.length - 1) % input.length];
      if (ins(cur)) {
        if (!ins(prev)) out.push(cut(prev, cur));
        out.push(cur);
      } else if (ins(prev)) out.push(cut(prev, cur));
    }
  }
  return out;
}

/** Clips an open polyline to a rectangle; returns the inside pieces. */
export function clipLine(pl: Pt[], r: [number, number, number, number]): Pt[][] {
  const [x0, y0, x1, y1] = r;
  const ins = (p: Pt) => p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1;
  const pieces: Pt[][] = [];
  let cur: Pt[] = [];
  for (let i = 0; i < pl.length; i++) {
    const p = pl[i];
    if (ins(p)) {
      if (!cur.length && i > 0) cur.push(edgeHit(pl[i - 1], p, r));
      cur.push(p);
    } else if (cur.length) {
      cur.push(edgeHit(pl[i - 1], p, r));
      pieces.push(cur);
      cur = [];
    }
  }
  if (cur.length > 1) pieces.push(cur);
  return pieces.filter((p) => p.length > 1);
}

function edgeHit(a: Pt, b: Pt, r: [number, number, number, number]): Pt {
  // binary search for the boundary crossing between an inside and an outside point
  const [x0, y0, x1, y1] = r;
  const ins = (p: Pt) => p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1;
  let lo = 0;
  let hi = 1;
  const aIn = ins(a);
  for (let k = 0; k < 30; k++) {
    const m = (lo + hi) / 2;
    if (ins(lerp(a, b, m)) === aIn) lo = m;
    else hi = m;
  }
  return lerp(a, b, aIn ? lo : hi);
}

/** Ramer-Douglas-Peucker simplification. */
export function simplify(pl: Pt[], tol: number): Pt[] {
  if (pl.length < 3) return pl;
  const keep = new Uint8Array(pl.length);
  keep[0] = keep[pl.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, pl.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop()!;
    let m = -1;
    let idx = -1;
    for (let k = i + 1; k < j; k++) {
      const d = segDist(pl[k], pl[i], pl[j]);
      if (d > m) {
        m = d;
        idx = k;
      }
    }
    if (m > tol) {
      keep[idx] = 1;
      stack.push([i, idx], [idx, j]);
    }
  }
  return pl.filter((_, k) => keep[k]);
}

/** Polyline resampled to n evenly spaced points. */
export function resample(pl: Pt[], n: number): Pt[] {
  const cum = [0];
  for (let i = 1; i < pl.length; i++) cum.push(cum[i - 1] + dist(pl[i - 1], pl[i]));
  const total = cum[cum.length - 1];
  const out: Pt[] = [];
  let j = 1;
  for (let k = 0; k < n; k++) {
    const s = (total * k) / (n - 1);
    while (j < pl.length - 1 && cum[j] < s) j++;
    const seg = cum[j] - cum[j - 1] || 1;
    out.push(lerp(pl[j - 1], pl[j], (s - cum[j - 1]) / seg));
  }
  return out;
}

/** Part of a resampled polyline between fractions t0 and t1 of its length. */
export function slicePl(pl: Pt[], t0: number, t1: number, n = 24): Pt[] {
  const r = resample(pl, 200);
  const a = Math.round(t0 * 199);
  const b = Math.round(t1 * 199);
  return resample(r.slice(Math.min(a, b), Math.max(a, b) + 1), n);
}

/**
 * Fiber lines that run "along" a muscle between two rails (e.g. its two side borders, both given
 * from origin to insertion): each line keeps a fixed fraction u between the rails.
 */
export function fibersAlong(r0: Pt[], r1: Pt[], count: number, t0 = 0.06, t1 = 0.94, n = 14): Pt[][] {
  const a = slicePl(r0, t0, t1, n);
  const b = slicePl(r1, t0, t1, n);
  const out: Pt[][] = [];
  for (let k = 1; k <= count; k++) {
    const u = k / (count + 1);
    out.push(a.map((p, i) => lerp(p, b[i], u)));
  }
  return out;
}

/** Straight fiber lines "across" a muscle: from rail r0 at t to rail r1 at t (e.g. origin line to insertion line). */
export function fibersAcross(r0: Pt[], r1: Pt[], count: number, inset = 0.08, margin = 0.06): Pt[][] {
  const a = resample(r0, 200);
  const b = resample(r1, 200);
  const out: Pt[][] = [];
  for (let k = 0; k < count; k++) {
    const t = margin + ((1 - 2 * margin) * (k + 0.5)) / count;
    const i = Math.round(t * 199);
    const p = a[i];
    const q = b[i];
    out.push([lerp(p, q, inset), lerp(p, q, 1 - inset)]);
  }
  return out;
}

/** Parameters t where the line p + t*d crosses the polygon outline, sorted. */
function crossings(poly: Pt[], p: Pt, d: Pt): number[] {
  const ts: number[] = [];
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j];
    const e: Pt = [poly[i][0] - a[0], poly[i][1] - a[1]];
    const den = d[0] * e[1] - d[1] * e[0];
    if (Math.abs(den) < 1e-12) continue;
    const w: Pt = [a[0] - p[0], a[1] - p[1]];
    const t = (w[0] * e[1] - w[1] * e[0]) / den;
    const u = (w[0] * d[1] - w[1] * d[0]) / den;
    if (u >= 0 && u < 1) ts.push(t);
  }
  return ts.sort((x, y) => x - y);
}

/**
 * Parallel fiber lines across a shape. angle in degrees (0 = pointing right, 90 = down),
 * spacing between lines, trim = fraction cut off each end of every line.
 */
export function hatch(poly: Pt[], angle: number, spacing: number, trim = 0.12, minLen = 5): Pt[][] {
  const r = (angle * Math.PI) / 180;
  const d: Pt = [Math.cos(r), Math.sin(r)];
  const nrm: Pt = [-d[1], d[0]];
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of poly) {
    const o = p[0] * nrm[0] + p[1] * nrm[1];
    lo = Math.min(lo, o);
    hi = Math.max(hi, o);
  }
  const out: Pt[][] = [];
  const span = hi - lo;
  const n = Math.max(1, Math.floor(span / spacing));
  const start = lo + (span - (n - 1) * spacing) / 2;
  for (let k = 0; k < n; k++) {
    const o = start + k * spacing;
    const p0: Pt = [nrm[0] * o, nrm[1] * o];
    const ts = crossings(poly, p0, d);
    for (let i = 0; i + 1 < ts.length; i += 2) {
      const len = ts[i + 1] - ts[i];
      if (len * (1 - 2 * trim) < minLen) continue;
      const t0 = ts[i] + len * trim;
      const t1 = ts[i + 1] - len * trim;
      out.push([
        [p0[0] + d[0] * t0, p0[1] + d[1] * t0],
        [p0[0] + d[0] * t1, p0[1] + d[1] * t1],
      ]);
    }
  }
  return out;
}

/**
 * Fiber lines that converge on a focus (fan-shaped muscles: pecs, deltoid, traps...).
 * Lines are cut at the outline, then trimmed by trimNear (focus end) / trimFar fractions.
 */
export function rays(poly: Pt[], focus: Pt, count: number, trimNear = 0.3, trimFar = 0.08, minLen = 5): Pt[][] {
  const c = poly.reduce((s, p) => [s[0] + p[0] / poly.length, s[1] + p[1] / poly.length] as Pt, [0, 0] as Pt);
  const base = Math.atan2(c[1] - focus[1], c[0] - focus[0]);
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of poly) {
    if (dist(p, focus) < 1e-6) continue;
    let a = Math.atan2(p[1] - focus[1], p[0] - focus[0]) - base;
    while (a > Math.PI) a -= 2 * Math.PI;
    while (a < -Math.PI) a += 2 * Math.PI;
    lo = Math.min(lo, a);
    hi = Math.max(hi, a);
  }
  const out: Pt[][] = [];
  for (let k = 1; k <= count; k++) {
    const a = base + lo + ((hi - lo) * k) / (count + 1);
    const d: Pt = [Math.cos(a), Math.sin(a)];
    const ts = crossings(poly, focus, d).filter((t) => t > 1e-6);
    // the focus may sit on the outline: pair crossings from the inside
    const startInside = inside([focus[0] + d[0] * 0.01, focus[1] + d[1] * 0.01], poly);
    const pts = startInside ? [0, ...ts] : ts;
    for (let i = 0; i + 1 < pts.length; i += 2) {
      const len = pts[i + 1] - pts[i];
      const t0 = pts[i] + len * trimNear;
      const t1 = pts[i + 1] - len * trimFar;
      if (t1 - t0 < minLen) continue;
      out.push([
        [focus[0] + d[0] * t0, focus[1] + d[1] * t0],
        [focus[0] + d[0] * t1, focus[1] + d[1] * t1],
      ]);
    }
  }
  return out;
}

/** Smooth open path through a polyline (subsampled). */
export function smoothOpen(pl: Pt[], keep = 6): Seg[] {
  const pts = pl.length <= 2 ? pl : resample(pl, Math.max(2, Math.min(keep, pl.length)));
  return crSegs(pts);
}
