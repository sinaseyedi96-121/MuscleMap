/**
 * Preparation of the anatomy SVGs for inlining (CONTRIBUTING.md § Anatomy SVGs).
 *
 * The files are validated at build time (no scripts, styles or links); we still sanitize them here
 * as defense in depth. Every figure gets its own copy with:
 *  - role classes on the muscle groups (m-primary / m-secondary / m-stabilizer / m-off, m-deep, m-hl),
 *  - outline clones (class "mo") appended after their siblings, so outlines are never covered by a neighbor,
 *  - tabindex / role="button" / aria-label on the muscles that are interactive,
 *  - all ids removed (several copies of a body map can be on one page),
 *  - optionally: one panel only, a cropped viewBox, unused deep muscles removed.
 * Panels and layers may be nested either way (panel > layers or layers > panel).
 */
import type { Role } from '../schema/constants';
import { getMuscle } from '../data/muscles';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MuscleInfo {
  id: string;
  deep: boolean;
  role?: Role;
  panel?: string;
}

export interface PrepareOptions {
  roles?: Readonly<Record<string, Role>>;
  /** Muscles drawn in the UI accent color (muscle page). */
  highlight?: readonly string[];
  /** Coverage band per muscle (1–3), drawn as a sequential fill (weekly plan). */
  levels?: Readonly<Record<string, number>>;
  /** Which muscle groups become buttons. */
  interactive?: (m: MuscleInfo) => boolean;
  /** aria-label of an interactive muscle. */
  label?: (m: MuscleInfo) => string;
  /** Keep only this panel (data-panel); elements outside every panel stay. */
  panel?: string;
  /** "used": keep only deep muscles with a role or highlight (body maps). "all": keep everything (CSS decides). */
  deep?: 'used' | 'all';
  /** Tendon layer: left out unless given. `ids` keeps only these; `interactive` makes them buttons named by `label`. */
  tendons?: { ids?: readonly string[]; interactive?: boolean; label?: (id: string) => string };
  viewBox?: Box;
  /** Accessible name of the figure. */
  title?: string;
  className?: string;
}

const ALLOWED = new Set(['svg', 'g', 'path', 'polygon', 'polyline', 'ellipse', 'circle', 'rect', 'line']);
const ROLE_ORDER: Role[] = ['stabilizer', 'secondary', 'primary'];

const parsed = new Map<string, Element | null>();

function sanitize(root: Element): void {
  for (const el of Array.from(root.querySelectorAll('*'))) if (!ALLOWED.has(el.localName)) el.remove();
  for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
    for (const a of Array.from(el.attributes)) {
      const n = a.name.toLowerCase();
      if (n.startsWith('on') || n === 'style' || n === 'id' || n === 'class' || a.localName === 'href') el.removeAttribute(a.name);
    }
  }
}

/** Parsed and sanitized root <svg>, cached per file content. Do not modify: clone it. */
function parse(raw: string): Element | null {
  if (parsed.has(raw)) return parsed.get(raw) ?? null;
  let root: Element | null = null;
  try {
    const doc = new DOMParser().parseFromString(raw, 'image/svg+xml');
    if (doc.documentElement?.localName === 'svg' && !doc.getElementsByTagName('parsererror').length) {
      root = doc.documentElement;
      sanitize(root);
    }
  } catch {
    root = null;
  }
  parsed.set(raw, root);
  return root;
}

const layerOf = (el: Element) => el.closest('[data-layer]')?.getAttribute('data-layer') ?? '';
const panelOf = (el: Element) => el.closest('[data-panel]')?.getAttribute('data-panel') ?? undefined;

export function parseViewBox(v: string | null | undefined): Box | null {
  const n = (v ?? '').trim().split(/[\s,]+/).map(Number);
  return n.length === 4 && n.every(Number.isFinite) && n[2] > 0 && n[3] > 0 ? { x: n[0], y: n[1], w: n[2], h: n[3] } : null;
}

export function svgViewBox(raw: string): Box | null {
  const root = parse(raw);
  return root ? parseViewBox(root.getAttribute('viewBox')) : null;
}

/** Names of the panels in a file, in document order (empty when the file has none). */
export function svgPanels(raw: string): string[] {
  const root = parse(raw);
  if (!root) return [];
  const names: string[] = [];
  for (const p of Array.from(root.querySelectorAll('[data-panel]'))) {
    const n = p.getAttribute('data-panel') ?? '';
    if (n && !names.includes(n)) names.push(n);
  }
  return names;
}

/** Muscle ids drawn in a file (any layer). */
export function svgMuscleIds(raw: string): Set<string> {
  const root = parse(raw);
  const ids = new Set<string>();
  if (root) for (const g of Array.from(root.querySelectorAll('[data-muscle]'))) ids.add(g.getAttribute('data-muscle') ?? '');
  return ids;
}

export interface MuscleAnchor extends MuscleInfo {
  x: number;
  y: number;
}
export interface PartAnchor {
  muscleId: string;
  part: string;
  panel?: string;
  x: number;
  y: number;
}

const parsePoint = (v: string | null): [number, number] | null => {
  const n = (v ?? '').split(',').map((s) => Number(s.trim()));
  return n.length === 2 && n.every(Number.isFinite) ? [n[0], n[1]] : null;
};

/** Label anchors of a detail SVG (root coordinates), one per muscle group, plus named parts (deduplicated). */
export function svgAnchors(raw: string): { muscles: MuscleAnchor[]; parts: PartAnchor[] } {
  const root = parse(raw);
  const muscles: MuscleAnchor[] = [];
  const parts: PartAnchor[] = [];
  if (!root) return { muscles, parts };
  for (const g of Array.from(root.querySelectorAll('[data-muscle]'))) {
    const id = g.getAttribute('data-muscle') ?? '';
    const p = parsePoint(g.getAttribute('data-anchor'));
    if (!p || !getMuscle(id)) continue;
    muscles.push({ id, deep: layerOf(g) === 'deep', panel: panelOf(g), x: p[0], y: p[1] });
  }
  for (const el of Array.from(root.querySelectorAll('[data-part]'))) {
    const muscleId = el.closest('[data-muscle]')?.getAttribute('data-muscle') ?? '';
    const part = el.getAttribute('data-part') ?? '';
    const p = parsePoint(el.getAttribute('data-part-anchor'));
    const panel = panelOf(el);
    if (!p || !muscleId || !part || parts.some((q) => q.muscleId === muscleId && q.part === part && q.panel === panel)) continue;
    parts.push({ muscleId, part, panel, x: p[0], y: p[1] });
  }
  return { muscles, parts };
}

function outlineClone(g: Element, cls: string): Element {
  const c = g.cloneNode(true) as Element;
  for (const h of Array.from(c.querySelectorAll('.hit'))) h.remove();
  for (const a of ['data-muscle', 'data-tendon', 'data-anchor', 'tabindex', 'role', 'aria-label']) c.removeAttribute(a);
  for (const el of Array.from(c.querySelectorAll('[data-part],[data-part-anchor]'))) {
    el.removeAttribute('data-part');
    el.removeAttribute('data-part-anchor');
  }
  c.setAttribute('class', cls);
  c.setAttribute('aria-hidden', 'true');
  return c;
}

/** Returns the SVG markup for one figure ('' if the file cannot be parsed). */
export function prepareSvg(raw: string, o: PrepareOptions = {}): string {
  const base = parse(raw);
  if (!base) return '';
  const svg = base.cloneNode(true) as Element;
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.setAttribute('class', ['anat', o.className].filter(Boolean).join(' '));
  if (o.viewBox) svg.setAttribute('viewBox', [o.viewBox.x, o.viewBox.y, o.viewBox.w, o.viewBox.h].map((n) => Math.round(n * 10) / 10).join(' '));

  if (o.panel) {
    for (const p of Array.from(svg.querySelectorAll('[data-panel]'))) if (p.getAttribute('data-panel') !== o.panel) p.remove();
  }

  const highlight = new Set(o.highlight ?? []);
  const outlines: { g: Element; cls: string; order: number }[] = [];
  let interactive = 0;

  for (const g of Array.from(svg.querySelectorAll('[data-muscle]'))) {
    const id = g.getAttribute('data-muscle') ?? '';
    const deep = layerOf(g) === 'deep';
    const role = o.roles?.[id];
    const hl = highlight.has(id);
    const level = o.levels?.[id] ?? 0;
    if (deep && o.deep === 'used' && !role && !hl && !level) {
      g.remove();
      continue;
    }
    const info: MuscleInfo = { id, deep, role, panel: panelOf(g) };
    const cls = ['m', role ? `m-${role}` : 'm-off'];
    if (deep) cls.push('m-deep');
    if (hl) cls.push('m-hl');
    if (level) cls.push(`m-lv${level}`);
    g.setAttribute('class', cls.join(' '));
    if (getMuscle(id) && o.interactive?.(info)) {
      g.setAttribute('tabindex', '0');
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', o.label ? o.label(info) : id);
      interactive++;
    }
    if (role || hl) {
      const kind = hl ? 'hl' : role!;
      outlines.push({ g, cls: `mo mo-${kind}${deep ? ' mo-deep' : ''}`, order: hl ? 3 : ROLE_ORDER.indexOf(role!) });
    }
  }
  if (o.deep === 'used') for (const d of Array.from(svg.querySelectorAll('[data-layer="deep-details"]'))) d.replaceChildren();

  const keepTendons = o.tendons ? new Set(o.tendons.ids ?? Array.from(svg.querySelectorAll('[data-tendon]')).map((g) => g.getAttribute('data-tendon') ?? '')) : null;
  if (!keepTendons) for (const l of Array.from(svg.querySelectorAll('[data-layer="tendons"]'))) l.remove();
  else {
    for (const g of Array.from(svg.querySelectorAll('[data-tendon]'))) {
      const id = g.getAttribute('data-tendon') ?? '';
      if (!keepTendons.has(id)) {
        g.remove();
        continue;
      }
      g.setAttribute('class', 'tendon');
      if (!o.tendons?.interactive) continue;
      // Tendons are thin: an invisible wide outline makes them easy to tap.
      for (const s of Array.from(g.querySelectorAll(SHAPES))) {
        const hit = s.cloneNode(false) as Element;
        hit.setAttribute('class', 'hit');
        g.insertBefore(hit, g.firstChild);
      }
      g.setAttribute('tabindex', '0');
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', o.tendons.label?.(id) ?? id);
      interactive++;
    }
  }

  // Outline clones go after their siblings (same coordinate system), strongest role on top.
  outlines.sort((a, b) => a.order - b.order);
  for (const { g, cls } of outlines) g.parentNode?.appendChild(outlineClone(g, cls));

  svg.setAttribute('role', interactive ? 'group' : 'img');
  if (o.title) svg.setAttribute('aria-label', o.title);
  else if (!interactive) svg.setAttribute('aria-hidden', 'true');
  return new XMLSerializer().serializeToString(svg);
}

// ------------------------------------------------------------------------------------- patterns

/** Pattern periods in user units (see components/SvgPatterns.tsx). */
const PATTERN_SIZES = [
  ['s', 5],
  ['m', 8],
  ['l', 12],
] as const;
/** On-screen period the hatching and dots should have, in CSS pixels. */
const PATTERN_TARGET_PX = 6;

/**
 * Patterns are drawn in the figure's own units, so their on-screen size depends on how large the
 * figure is shown. This picks the size class (pat-s / pat-m / pat-l) closest to ~6 px on screen.
 */
export function fitPatterns(svg: SVGSVGElement): void {
  const vb = svg.viewBox.baseVal;
  const r = svg.getBoundingClientRect();
  if (!vb || vb.width <= 0 || vb.height <= 0 || r.width <= 0) return;
  const scale = Math.min(r.width / vb.width, r.height > 0 ? r.height / vb.height : Infinity);
  const want = PATTERN_TARGET_PX / scale;
  let best: string = PATTERN_SIZES[1][0];
  let bestErr = Infinity;
  for (const [name, period] of PATTERN_SIZES) {
    const err = Math.abs(Math.log(period / want));
    if (err < bestErr) {
      best = name;
      bestErr = err;
    }
  }
  for (const [name] of PATTERN_SIZES) svg.classList.toggle(`pat-${name}`, name === best);
}

// ------------------------------------------------------------------------------------- rings

/** Draws an outline ring around muscle groups (focus, hover, selection) on top of their neighbors. */
export function setRing(scope: Element, target: Element | readonly Element[] | null, kind: 'focus' | 'hover' | 'sel'): void {
  for (const n of Array.from(scope.querySelectorAll(`.ring-${kind}`))) n.remove();
  const groups = target === null ? [] : Array.isArray(target) ? target : [target as Element];
  for (const g of groups) {
    if (!g.parentNode) continue;
    if (kind !== 'hover') g.parentNode.appendChild(outlineClone(g, `ring ring-${kind} ring-under`));
    g.parentNode.appendChild(outlineClone(g, `ring ring-${kind}`));
  }
}

// ------------------------------------------------------------------------------------- measuring

interface Measured {
  /** One box per muscle (all its shapes, e.g. both sides of the body). */
  muscles: Map<string, Box>;
  tendons: Map<string, Box>;
  /** One box per shape of each muscle (left and right side separately when drawn as separate shapes). */
  shapes: Map<string, Box[]>;
  panels: { name: string; box: Box }[];
}
const SHAPES = 'path, polygon, polyline, ellipse, circle, rect';
const measured = new Map<string, Measured>();

const unionBox = (a: Box, b: Box): Box => {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
};
export const unionBoxes = (boxes: Box[]): Box | null => (boxes.length ? boxes.reduce(unionBox) : null);

/**
 * Bounding boxes of every muscle and panel in root SVG coordinates. Renders the file once, hidden,
 * and caches the result. Must run in the browser after mount (it needs layout).
 */
export function measureSvg(raw: string): Measured {
  const hit = measured.get(raw);
  if (hit) return hit;
  const result: Measured = { muscles: new Map(), tendons: new Map(), shapes: new Map(), panels: [] };
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:absolute;left:-20000px;top:0;width:1000px;visibility:hidden;pointer-events:none;contain:layout';
  host.innerHTML = prepareSvg(raw, { deep: 'all', tendons: {} });
  document.body.appendChild(host);
  try {
    const svg = host.querySelector('svg') as SVGSVGElement | null;
    if (svg) {
      svg.style.cssText = 'display:block;width:1000px;height:auto';
      const inv = svg.getScreenCTM()?.inverse();
      if (inv) {
        const toUser = (r: DOMRect): Box => {
          const a = new DOMPoint(r.left, r.top).matrixTransform(inv);
          const b = new DOMPoint(r.right, r.bottom).matrixTransform(inv);
          return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
        };
        for (const g of Array.from(svg.querySelectorAll('[data-muscle]'))) {
          const r = g.getBoundingClientRect();
          if (r.width <= 0 && r.height <= 0) continue;
          const id = g.getAttribute('data-muscle') ?? '';
          const box = toUser(r);
          const prev = result.muscles.get(id);
          result.muscles.set(id, prev ? unionBox(prev, box) : box);
          const list = result.shapes.get(id) ?? [];
          for (const s of Array.from(g.querySelectorAll(SHAPES))) {
            const rs = s.getBoundingClientRect();
            if (rs.width > 0 || rs.height > 0) list.push(toUser(rs));
          }
          result.shapes.set(id, list);
        }
        for (const g of Array.from(svg.querySelectorAll('[data-tendon]'))) result.tendons.set(g.getAttribute('data-tendon') ?? '', toUser(g.getBoundingClientRect()));
        for (const p of Array.from(svg.querySelectorAll('[data-panel]'))) {
          const r = p.getBoundingClientRect();
          if (r.width <= 0 && r.height <= 0) continue;
          const name = p.getAttribute('data-panel') ?? '';
          const box = toUser(r);
          const prev = result.panels.find((q) => q.name === name);
          if (prev) prev.box = unionBox(prev.box, box);
          else result.panels.push({ name, box });
        }
      }
    }
  } finally {
    host.remove();
  }
  measured.set(raw, result);
  return result;
}

/** Pads a box and keeps it inside `limit`, with a minimum size and an aspect ratio (w/h) range. */
export function frameBox(box: Box, limit: Box, o: { pad: number; minW: number; minH: number; minAspect: number; maxAspect: number }): Box {
  let { x, y, w, h } = box;
  const grow = (dw: number, dh: number) => {
    x -= dw / 2;
    w += dw;
    y -= dh / 2;
    h += dh;
  };
  grow(w * o.pad * 2, h * o.pad * 2);
  grow(Math.max(0, o.minW - w), Math.max(0, o.minH - h));
  if (w / h > o.maxAspect) grow(0, w / o.maxAspect - h);
  if (w / h < o.minAspect) grow(h * o.minAspect - w, 0);
  // Keep inside the limit (shift first, then shrink if still too big).
  w = Math.min(w, limit.w);
  h = Math.min(h, limit.h);
  x = Math.min(Math.max(x, limit.x), limit.x + limit.w - w);
  y = Math.min(Math.max(y, limit.y), limit.y + limit.h - h);
  return { x, y, w, h };
}
