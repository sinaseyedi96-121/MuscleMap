/**
 * Open-licensed photos in data/photos/<exercise-id>/*.webp. Metadata (credit and license) comes from the
 * exercise's media.photos and is checked at build time.
 */
import type { Exercise, Photo } from '../schema/exercise';
import { EXERCISES } from './exercises';

const urls = import.meta.glob<string>('../../data/photos/**/*.webp', { query: '?url', import: 'default', eager: true });

const urlBySrc = new Map<string, string>();
for (const [path, url] of Object.entries(urls)) urlBySrc.set(path.replace(/^.*\/data\/photos\//, ''), url);

export interface ShownPhoto extends Photo {
  url: string;
}

const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
function usable(p: unknown): p is Photo {
  if (typeof p !== 'object' || p === null) return false;
  const o = p as Record<string, unknown>;
  return isStr(o.src) && isStr(o.alt) && isStr(o.credit) && isStr(o.license) && isStr(o.licenseUrl) && isStr(o.sourceUrl);
}

/** Photos to show for an exercise: only files that exist and have full license metadata. */
export function photosFor(ex: Exercise): ShownPhoto[] {
  const out: ShownPhoto[] = [];
  const seen = new Set<string>();
  for (const p of ex.media.photos) {
    if (!usable(p) || seen.has(p.src)) continue;
    const url = urlBySrc.get(p.src);
    if (!url) continue;
    seen.add(p.src);
    out.push({ ...p, url });
  }
  return out;
}

/** Every photo shown anywhere in the app, for the credits on the About page. */
export function allPhotos(): { exercise: Exercise; photo: ShownPhoto }[] {
  return EXERCISES.flatMap((exercise) => photosFor(exercise).map((photo) => ({ exercise, photo })));
}
