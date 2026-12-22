/** Shared SVG output settings and helpers for the anatomy generator. */
import { crSegs, resample, segsToD, type Pt } from './lib';
import type { MuscleInfo, ShapeDef } from './model';

export const ATTR = {
  muscle: 'fill="#3a404c" stroke="#0b0d11" stroke-width="1" stroke-linejoin="round"',
  silhouette: 'fill="#1b1f27" stroke="#3a414d" stroke-width="1" stroke-linejoin="round"',
  tendon: 'fill="#f6ecd2" stroke="#2a2417" stroke-width="1" stroke-linejoin="round"',
  line: 'fill="none" stroke="#0b0d11" stroke-opacity="0.55" stroke-width="0.6" stroke-linecap="round"',
};

export const LICENSE_DESC =
  'Original illustration for MuscleMap, licensed CC BY 4.0. Muscle shapes, origins and insertions were checked against public-domain plates from Gray’s Anatomy of the Human Body (1918).';

/** Smooth open path through a fiber polyline. */
export function lineD(pl: Pt[]): string {
  if (pl.length <= 2) return segsToD(crSegs(pl), false);
  const pts = resample(pl, Math.min(7, pl.length));
  return segsToD(crSegs(pts), false);
}

/** A muscle's role in a given body map: drawn as a muscle (in its layer) or as context. */
export function placement(d: ShapeDef, muscles: Map<string, MuscleInfo>, view: 'front' | 'back'): 'superficial' | 'deep' | 'silhouette' {
  if (d.kind !== 'muscle') return 'silhouette';
  const m = muscles.get(d.key);
  if (!m) throw new Error(`unknown muscle id "${d.key}" in the ${view} model`);
  const shown = m.view === view || m.view === 'both';
  return shown ? m.layer : 'silhouette';
}
