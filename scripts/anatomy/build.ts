/**
 * Generates the anatomy SVGs in data/anatomy/ from the body models.
 *
 *   npx tsx scripts/anatomy/build.ts            # all files
 *   npx tsx scripts/anatomy/build.ts front      # only files whose name contains "front"
 *
 * Do not edit the SVGs by hand: change the models (front.ts, back.ts, details.ts) and rebuild.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mapSegs, mirrorX, revSegs, segsToD, type Seg } from './lib';
import { loadMuscles, type EllipseDef, type Model, type MuscleInfo, type ShapeDef } from './model';
import { ATTR, LICENSE_DESC, lineD, placement } from './svg';
import { detailSvgs } from './details';
import { frontModel } from './front';
import { TENDONS } from './tendons';
import { backModel } from './back';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const OUT = join(ROOT, 'data', 'anatomy');

export { ATTR, LICENSE_DESC, lineD, placement };

function ellipseEl(e: EllipseDef, mirrorCx: number | null, attr: string): string {
  const cx = mirrorCx === null ? e.cx : 2 * mirrorCx - e.cx;
  return `<ellipse cx="${fmt1(cx)}" cy="${fmt1(e.cy)}" rx="${fmt1(e.rx)}" ry="${fmt1(e.ry)}" ${attr}/>`;
}
const fmt1 = (n: number) => (Math.round(n * 10) / 10).toString();

export function bodyMapSvg(model: Model, muscles: Map<string, MuscleInfo>): string {
  const W = model.width;
  const mir = mirrorX(W / 2);
  const both = (d: ShapeDef): Seg[][] => {
    const out = d.pieces.map((p) => p.segs);
    if (d.mirror !== false) out.push(...d.pieces.map((p) => mapSegs(p.segs, mir)));
    return out;
  };
  const sil: string[] = [];
  const outline = [...model.outline, ...revSegs(mapSegs(model.outline, mir))];
  sil.push(`<path d="${segsToD(outline)}" ${ATTR.silhouette}/>`);
  for (const d of model.under ?? []) {
    const half = d.pieces[0].segs;
    sil.push(`<path d="${segsToD([...half, ...revSegs(mapSegs(half, mir))])}" ${ATTR.silhouette}/>`);
  }
  const groups: Record<'superficial' | 'deep', Map<string, string[]>> = { superficial: new Map(), deep: new Map() };
  const lines: Record<'details' | 'deep-details', string[]> = { details: [], 'deep-details': [] };
  for (const d of model.shapes) {
    const where = placement(d, muscles, model.view);
    const paths = both(d).map((segs) => `<path d="${segsToD(segs)}" ${where === 'silhouette' ? ATTR.silhouette : ATTR.muscle}/>`);
    if (where === 'silhouette') {
      sil.push(...paths);
      continue;
    }
    const g = groups[where].get(d.key) ?? [];
    g.push(...paths);
    groups[where].set(d.key, g);
    if (d.fibers?.length) {
      const half = d.fibers.flatMap((g) => g(1));
      const pls = [...half, ...(d.mirror !== false ? half.map((f) => f.map(mir)) : [])];
      lines[where === 'deep' ? 'deep-details' : 'details'].push(`<path d="${pls.map(lineD).join('')}" ${ATTR.line}/>`);
    }
  }
  for (const e of model.ellipses ?? []) {
    const attr = e.layer === 'silhouette' ? ATTR.silhouette : ATTR.line;
    const target = e.layer === 'silhouette' ? sil : lines.details;
    target.push(ellipseEl(e, null, attr));
    if (e.mirror !== false) target.push(ellipseEl(e, W / 2, attr));
  }
  for (const pl of model.lines ?? []) lines.details.push(`<path d="${lineD(pl)}${lineD(pl.map(mir))}" ${ATTR.line}/>`);
  for (const pl of model.midLines ?? []) lines.details.push(`<path d="${lineD(pl)}" ${ATTR.line}/>`);

  // Groups keep the model's order, so overlapping deep muscles are drawn deepest first.
  const groupXml = (layer: 'superficial' | 'deep') =>
    [...groups[layer].entries()]
      .map(([id, paths]) => `<g id="${id}" data-muscle="${id}">\n${paths.join('\n')}\n</g>`)
      .join('\n');

  const tendonXml = TENDONS[model.view]
    .map((t) => {
      const segs = [...t.pieces, ...t.pieces.map((p) => mapSegs(p, mir))];
      return `<g data-tendon="${t.id}">\n${segs.map((p) => `<path d="${segsToD(p)}" ${ATTR.tendon}/>`).join('\n')}\n</g>`;
    })
    .join('\n');

  const title = model.view === 'front' ? 'MuscleMap body map, front view' : 'MuscleMap body map, back view';
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${model.height}">`,
    `<title>${title}</title>`,
    `<desc>${LICENSE_DESC}</desc>`,
    `<g data-layer="silhouette">\n${sil.join('\n')}\n</g>`,
    `<g data-layer="superficial">\n${groupXml('superficial')}\n</g>`,
    `<g data-layer="details">\n${lines.details.join('\n')}\n</g>`,
    `<g data-layer="deep">\n${groupXml('deep')}\n</g>`,
    `<g data-layer="deep-details">\n${lines['deep-details'].join('\n')}\n</g>`,
    `<g data-layer="tendons">\n${tendonXml}\n</g>`,
    `</svg>`,
    '',
  ].join('\n');
}

function main() {
  const filter = process.argv[2] ?? '';
  const muscles = loadMuscles(ROOT);
  mkdirSync(OUT, { recursive: true });
  const write = (name: string, svg: string) => {
    if (filter && !name.includes(filter)) return;
    writeFileSync(join(OUT, name), svg);
    console.log(`wrote data/anatomy/${name} (${(Buffer.byteLength(svg) / 1024).toFixed(1)} KB)`);
  };
  const front = frontModel();
  write('body-front.svg', bodyMapSvg(front, muscles));
  const back = backModel(front);
  write('body-back.svg', bodyMapSvg(back, muscles));
  for (const [name, svg] of detailSvgs(front, back, muscles)) write(name, svg);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
