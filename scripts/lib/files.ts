/** Node-side helpers to read the content folders (used by the validator, previews and tests). */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DATA = join(ROOT, 'data');
export const PATHS = {
  muscles: join(DATA, 'muscles.json'),
  tendons: join(DATA, 'tendons.json'),
  pains: join(DATA, 'pains.json'),
  exercises: join(DATA, 'exercises'),
  poses: join(DATA, 'poses'),
  anatomy: join(DATA, 'anatomy'),
  photos: join(DATA, 'photos'),
  credits: join(ROOT, 'CREDITS.md'),
};

/** All files below `dir`, as absolute paths. Missing folder → empty list. */
export function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out.sort();
}

/** Path relative to `base`, always with forward slashes. */
export const rel = (base: string, file: string) => relative(base, file).split(sep).join('/');

export interface JsonFile {
  file: string;
  data: unknown;
  error?: string;
}

export function readJson(file: string): JsonFile {
  try {
    return { file, data: JSON.parse(readFileSync(file, 'utf8')) };
  } catch (e) {
    return { file, data: undefined, error: (e as Error).message };
  }
}

export const exerciseFiles = () => walk(PATHS.exercises).filter((f) => f.endsWith('.json'));
/** Pose files keyed by their reference, e.g. "barbell-curl/start". */
export function poseFiles(): Map<string, string> {
  const m = new Map<string, string>();
  for (const f of walk(PATHS.poses)) if (f.endsWith('.json')) m.set(rel(PATHS.poses, f).replace(/\.json$/, ''), f);
  return m;
}
export const anatomyFiles = () => walk(PATHS.anatomy).filter((f) => f.endsWith('.svg'));
/** Photo files relative to data/photos (e.g. "barbell-curl/start.webp"), ignoring the manifest. */
export const photoFiles = () =>
  walk(PATHS.photos)
    .map((f) => rel(PATHS.photos, f))
    .filter((f) => !f.endsWith('.json') && !f.endsWith('.md'));
