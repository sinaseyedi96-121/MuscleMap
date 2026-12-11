/**
 * Anatomy SVGs (data/anatomy/*.svg), loaded lazily as raw strings and inlined by the app.
 *
 * During development, src/dev-mocks/anatomy/ holds crude mock files with the same names and structure.
 * A real file always wins over its mock. When the mock folder is deleted, its glob is simply empty.
 */
import type { DetailRegion } from '../schema/constants';
import { createAsyncCache } from '../lib/asyncCache';

const real = import.meta.glob<string>('../../data/anatomy/*.svg', { query: '?raw', import: 'default' });
// DEV MOCKS: may be removed together with src/dev-mocks/ (if left in, the glob is just empty).
const mocks = import.meta.glob<string>('../dev-mocks/anatomy/*.svg', { query: '?raw', import: 'default' });

const fileName = (path: string) => path.slice(path.lastIndexOf('/') + 1);
const loaders = new Map<string, () => Promise<string>>();
for (const [path, load] of Object.entries(mocks)) loaders.set(fileName(path), load);
for (const [path, load] of Object.entries(real)) loaders.set(fileName(path), load);

export type BodyView = 'front' | 'back';
export const bodyFile = (view: BodyView) => `body-${view}.svg`;
export const detailFile = (region: DetailRegion) => `detail-${region}.svg`;

export const anatomy = createAsyncCache<string>(async (file) => {
  const load = loaders.get(file);
  if (!load) return null;
  const svg = await load();
  return typeof svg === 'string' && svg.includes('<svg') ? svg : null;
});

/** Warm the cache for the two body maps (used on almost every page). */
export function preloadBodyMaps(): void {
  void anatomy.load(bodyFile('front'));
  void anatomy.load(bodyFile('back'));
}
