/**
 * Detail views (detail-<region>.svg): enlarged crops of the front and back body models, one
 * `<g data-panel>` per view, side by side. Using the body models keeps every file consistent with
 * the body maps; the crops get denser fiber lines than the maps.
 *
 * Every coordinate and anchor is written in root viewBox units (no transforms). Shapes that cross
 * a panel edge are clipped to the panel rectangle.
 */
import { area, clipLine, clipRect, mapSegs, mirrorX, polylabel, polyToD, revSegs, sample, segsToD, simplify, type Pt, type Seg } from './lib';
import type { EllipseDef, Model, MuscleInfo } from './model';
import { ATTR, LICENSE_DESC, lineD, placement } from './svg';

type Rect = [number, number, number, number];

interface PanelSpec {
  model: Model;
  /** Crop in body-map units: x, y, width, height. */
  crop: Rect;
  /** Muscles left out of this panel (e.g. a deep muscle that would hide another one). */
  omit?: string[];
  /** Muscles drawn on one side only ('left' = viewer's left half), so stacked deep muscles both show. */
  half?: Record<string, 'left' | 'right'>;
  /** Muscles drawn split into their named parts (erector spinae columns). */
  parts?: string[];
}

interface DetailSpec {
  region: string;
  label: string;
  panels: PanelSpec[];
}

const WIDTH = 600;
const GAP = 20;
const f1 = (n: number) => (Math.round(n * 10) / 10).toString();

function ellipsePoly(e: EllipseDef, cx: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    out.push([cx + e.rx * Math.cos(a), e.cy + e.ry * Math.sin(a)]);
  }
  return out;
}

function renderPanel(p: PanelSpec, X: number, Y: number, scale: number, muscles: Map<string, MuscleInfo>) {
  const [cx, cy, cw, ch] = p.crop;
  const rect: Rect = [cx, cy, cx + cw, cy + ch];
  const T = (q: Pt): Pt => [X + (q[0] - cx) * scale, Y + (q[1] - cy) * scale];
  const m = p.model;
  const mir = mirrorX(m.width / 2);
  const density = scale / 1.5;

  /** Path data and visible polygon (panel units) of a closed shape, or null if it is not in the crop. */
  const shape = (segs: Seg[]): { d: string; poly: Pt[] } | null => {
    const pts = segs.flatMap((s) => [s.a, s.c1, s.c2, s.b]);
    const inside = pts.every((q) => q[0] >= rect[0] && q[0] <= rect[2] && q[1] >= rect[1] && q[1] <= rect[3]);
    const poly = sample(segs, 0.5);
    if (inside) return { d: segsToD(mapSegs(segs, T)), poly: poly.map(T) };
    return polyShape(poly);
  };
  const polyShape = (poly: Pt[]): { d: string; poly: Pt[] } | null => {
    const clipped = clipRect(poly, rect);
    if (clipped.length < 3 || Math.abs(area(clipped)) < 1) return null;
    const ring = simplify([...clipped, clipped[0]], 0.08).slice(0, -1);
    return { d: polyToD(ring.map(T)), poly: clipped.map(T) };
  };
  const label = (poly: Pt[]) => {
    const [x, y] = polylabel(poly, 0.5);
    return `${f1(x)},${f1(y)}`;
  };

  const sil: string[] = [];
  const outline = [...m.outline, ...revSegs(mapSegs(m.outline, mir))];
  const o = shape(outline);
  if (o) sil.push(`<path d="${o.d}" ${ATTR.silhouette}/>`);
  for (const d of m.under ?? []) {
    const half = d.pieces[0].segs;
    const full = [...half, ...revSegs(mapSegs(half, mir))];
    const u = shape(full);
    if (u) sil.push(`<path d="${u.d}" ${ATTR.silhouette}/>`);
  }

  const groups: Record<'superficial' | 'deep', string[]> = { superficial: [], deep: [] };
  const lines: Record<'details' | 'deep-details', string[]> = { details: [], 'deep-details': [] };

  for (const d of m.shapes) {
    if (p.omit?.includes(d.key)) continue;
    const where = placement(d, muscles, m.view);
    const side = p.half?.[d.key];
    const useParts = !!(p.parts?.includes(d.key) && d.parts);
    const src = useParts ? d.parts! : d.pieces;
    const pieces: Array<{ segs: Seg[]; part?: string }> = [];
    if (side !== 'right') pieces.push(...src.map((pc) => ({ segs: pc.segs, part: pc.part })));
    if (d.mirror !== false && side !== 'left') pieces.push(...src.map((pc) => ({ segs: mapSegs(pc.segs, mir), part: pc.part })));

    const out: Array<{ d: string; poly: Pt[]; part?: string }> = [];
    for (const pc of pieces) {
      const r = shape(pc.segs);
      if (r) out.push({ ...r, part: pc.part });
    }
    if (!out.length) continue;
    if (where === 'silhouette') {
      sil.push(...out.map((r) => `<path d="${r.d}" ${ATTR.silhouette}/>`));
      continue;
    }
    const best = out.reduce((a, b) => (Math.abs(area(b.poly)) > Math.abs(area(a.poly)) ? b : a));
    const paths = out.map((r) =>
      r.part ? `<path data-part="${r.part}" data-part-anchor="${label(r.poly)}" d="${r.d}" ${ATTR.muscle}/>` : `<path d="${r.d}" ${ATTR.muscle}/>`,
    );
    groups[where].push(`<g data-muscle="${d.key}" data-anchor="${label(best.poly)}">\n${paths.join('\n')}\n</g>`);

    if (d.fibers?.length) {
      const half = d.fibers.flatMap((g) => g(density));
      const pls = [...(side !== 'right' ? half : []), ...(d.mirror !== false && side !== 'left' ? half.map((f) => f.map(mir)) : [])];
      const ds = pls.flatMap((pl) => clipLine(pl, rect)).filter((pl) => pl.length > 1).map((pl) => lineD(pl.map(T)));
      if (ds.length) lines[where === 'deep' ? 'deep-details' : 'details'].push(`<path d="${ds.join('')}" ${ATTR.line}/>`);
    }
  }

  for (const e of m.ellipses ?? []) {
    const centers = e.mirror === false ? [e.cx] : [e.cx, m.width - e.cx];
    for (const c of centers) {
      const r = polyShape(ellipsePoly(e, c));
      if (!r) continue;
      if (e.layer === 'silhouette') sil.push(`<path d="${r.d}" ${ATTR.silhouette}/>`);
      else lines.details.push(`<path d="${r.d}" ${ATTR.line}/>`);
    }
  }

  return [
    `<g data-panel="${m.view}">`,
    `<g data-layer="silhouette">\n${sil.join('\n')}\n</g>`,
    `<g data-layer="superficial">\n${groups.superficial.join('\n')}\n</g>`,
    `<g data-layer="details">\n${lines.details.join('\n')}\n</g>`,
    `<g data-layer="deep">\n${groups.deep.join('\n')}\n</g>`,
    `<g data-layer="deep-details">\n${lines['deep-details'].join('\n')}\n</g>`,
    `</g>`,
  ].join('\n');
}

export function detailSvg(spec: DetailSpec, muscles: Map<string, MuscleInfo>): string {
  const n = spec.panels.length;
  const pw = (WIDTH - GAP * (n - 1)) / n;
  const scales = spec.panels.map((p) => pw / p.crop[2]);
  const heights = spec.panels.map((p, i) => p.crop[3] * scales[i]);
  const H = Math.ceil(Math.max(...heights));
  const body = spec.panels.map((p, i) => renderPanel(p, i * (pw + GAP), (H - heights[i]) / 2, scales[i], muscles));
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${H}">`,
    `<title>MuscleMap detail view: ${spec.label}</title>`,
    `<desc>${LICENSE_DESC}</desc>`,
    ...body,
    `</svg>`,
    '',
  ].join('\n');
}

/** The 11 detail views. Crops are in body-map units (x, y, width, height); panels in one file share a height. */
export function detailSpecs(front: Model, back: Model): DetailSpec[] {
  const abdominalDeep = ['internal-oblique', 'transversus-abdominis'];
  return [
    {
      region: 'shoulder',
      label: 'shoulder',
      panels: [
        { model: front, crop: [55, 140, 120, 150], omit: ['pectoralis-minor'] },
        { model: back, crop: [55, 140, 120, 150] },
      ],
    },
    { region: 'chest', label: 'chest', panels: [{ model: front, crop: [95, 150, 210, 150], omit: ['subscapularis'] }] },
    {
      region: 'upper-arm',
      label: 'upper arm',
      panels: [
        { model: front, crop: [40, 185, 100, 190], omit: ['subscapularis', 'pectoralis-minor', ...abdominalDeep] },
        { model: back, crop: [40, 185, 100, 190], omit: ['supraspinatus'] },
      ],
    },
    {
      region: 'forearm',
      label: 'forearm',
      panels: [
        { model: front, crop: [18, 295, 95, 190] },
        { model: back, crop: [18, 295, 95, 190] },
      ],
    },
    { region: 'upper-back', label: 'upper back', panels: [{ model: back, crop: [85, 100, 230, 230] }] },
    { region: 'lower-back', label: 'lower back', panels: [{ model: back, crop: [110, 270, 180, 200], parts: ['erector-spinae'] }] },
    {
      region: 'core',
      label: 'core',
      panels: [{ model: front, crop: [110, 260, 180, 220], half: { 'internal-oblique': 'left', 'transversus-abdominis': 'right' } }],
    },
    {
      region: 'hip',
      label: 'hip',
      panels: [
        { model: front, crop: [104, 372, 96, 170], omit: abdominalDeep },
        { model: back, crop: [104, 372, 96, 170] },
      ],
    },
    { region: 'thigh-front', label: 'front of the thigh', panels: [{ model: front, crop: [95, 400, 210, 260], omit: abdominalDeep }] },
    { region: 'thigh-back', label: 'back of the thigh', panels: [{ model: back, crop: [95, 400, 210, 260] }] },
    {
      region: 'lower-leg',
      label: 'lower leg',
      panels: [
        { model: front, crop: [110, 615, 95, 270] },
        { model: back, crop: [110, 615, 95, 270] },
      ],
    },
  ];
}

export function detailSvgs(front: Model, back: Model, muscles: Map<string, MuscleInfo>): Array<[string, string]> {
  return detailSpecs(front, back).map((spec) => [`detail-${spec.region}.svg`, detailSvg(spec, muscles)]);
}

export type { DetailSpec, PanelSpec };
