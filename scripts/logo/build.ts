/**
 * Builds the app logo and icons from the body maps: one body split down the middle, the front muscles on the left in
 * red, the back muscles on the right in teal. No letters. Run `npm run logo:build` after changing the body maps.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { PATHS, ROOT } from '../lib/files';

const BG = '#14171d';
const BODY = '#39414f';
const RED = '#ee4430';
const RED_DARK = '#c22d1c';
const RED_LIGHT = '#ff7a5c';
const TEAL = '#72f5e6';
/** The part of the 400 x 920 body map that fills the icon: x, y, size. */
const BOX = [10, 10, 380] as const;

const color = (id: string): string => {
  const is = (...names: string[]) => names.some((n) => id.startsWith(n));
  if (is('deltoid', 'rectus-abdominis')) return RED_LIGHT;
  if (is('biceps', 'triceps', 'brachi', 'external')) return RED_DARK;
  return RED;
};
/** True when a path has a point inside the icon and on the wanted side. */
function visible(d: string, side: 'left' | 'right'): boolean {
  const n = (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  for (let i = 0; i + 1 < n.length; i += 2) {
    const [x, y] = [n[i], n[i + 1]];
    if (y < BOX[1] + BOX[2] && y > 0 && (side === 'left' ? x < 200 : x > 200)) return true;
  }
  return false;
}
function half(view: 'front' | 'back', side: 'left' | 'right'): string {
  const svg = readFileSync(join(PATHS.anatomy, `body-${view}.svg`), 'utf8');
  const layer = (n: string) => svg.split(`<g data-layer="${n}"`)[1]?.split('<g data-layer=')[0] ?? '';
  const paths = (s: string) => [...s.matchAll(/\sd="([^"]+)"/g)].map((m) => m[1]).filter((d) => visible(d, side));
  const round = (d: string) => d.replace(/-?\d*\.\d+/g, (v) => String(Math.round(Number(v) * 10) / 10));
  const body = `<path fill="${BODY}" d="${paths(layer('silhouette')).map(round).join('')}"/>`;
  const muscles = [...layer('superficial').matchAll(/data-muscle="([^"]+)"[^>]*>([\s\S]*?)<\/g>/g)]
    .map((m) => ({ id: m[1], d: paths(m[2]).map(round).join('') }))
    .filter((m) => m.d)
    .map((m) => `<path fill="${view === 'front' ? color(m.id) : TEAL}" d="${m.d}"/>`);
  return body + `<g stroke="${BG}" stroke-width="3.5" stroke-linejoin="round">${muscles.join('')}</g>`;
}
const [x, y, s] = BOX;
const art = `<clipPath id="l"><path d="M0 0H197V920H0Z"/></clipPath><clipPath id="r"><path d="M203 0H400V920H203Z"/></clipPath><g clip-path="url(#l)">${half('front', 'left')}</g><g clip-path="url(#r)">${half('back', 'right')}</g>`;
const icon = (rx: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${s} ${s}"><clipPath id="t"><rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${rx}"/></clipPath><g clip-path="url(#t)"><path fill="${BG}" d="M${x} ${y}h${s}v${s}h${-s}Z"/>${art}</g></svg>`;

const pub = (f: string) => join(ROOT, 'public', f);
const rounded = icon(84);
writeFileSync(pub('favicon.svg'), rounded);
writeFileSync(join(ROOT, 'src', 'assets', 'logo.svg'), rounded);
// The Home Screen rounds the corners itself, so the PNG icons are full squares.
for (const [f, size] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]] as const) {
  await sharp(Buffer.from(icon(0)), { density: 200 }).resize(size, size).flatten({ background: BG }).png({ compressionLevel: 9 }).toFile(pub(f));
}
console.log(`logo: ${(rounded.length / 1024).toFixed(1)} KB SVG, 3 PNG icons`);
