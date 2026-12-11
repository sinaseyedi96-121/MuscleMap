/** Pose figures (data/poses/<folder>/<name>.json), loaded lazily per reference such as "barbell-curl/start". */
import { createAsyncCache } from '../lib/asyncCache';
import { normalizePose, type NormalizedPose } from '../lib/pose';
import type { Pose } from '../schema/pose';

const files = import.meta.glob<unknown>('../../data/poses/**/*.json', { import: 'default' });

const loaders = new Map<string, () => Promise<unknown>>();
for (const [path, load] of Object.entries(files)) {
  loaders.set(path.replace(/^.*\/data\/poses\//, '').replace(/\.json$/, ''), load);
}

export const hasPose = (ref: string) => loaders.has(ref);

export const poses = createAsyncCache<NormalizedPose>(async (ref) => {
  const load = loaders.get(ref);
  if (!load) return null;
  const data = await load();
  if (typeof data !== 'object' || data === null || !('joints' in data)) return null;
  // normalizePose throws on a pose that is missing joints (a file that is still being written).
  return normalizePose(data as Pose);
});
