import rawMuscles from '../../data/muscles.json';
import { MUSCLE_REGIONS, type MuscleRegion } from '../schema/constants';
import type { Muscle } from '../schema/muscle';

/** All muscles, in the order of data/muscles.json (validated at build time). */
export const MUSCLES: readonly Muscle[] = rawMuscles as unknown as Muscle[];

const byId = new Map(MUSCLES.map((m) => [m.id, m]));

export const getMuscle = (id: string): Muscle | undefined => byId.get(id);
export const isDeep = (m: Muscle): boolean => m.layer === 'deep';

/** Muscles grouped by body region, in the canonical region order. Empty regions are left out. */
export function musclesByRegion(list: readonly Muscle[] = MUSCLES): { region: MuscleRegion; muscles: Muscle[] }[] {
  return MUSCLE_REGIONS.map((region) => ({ region, muscles: list.filter((m) => m.region === region) })).filter((g) => g.muscles.length > 0);
}

/** Body-map files a muscle appears on. */
export function viewsOf(m: Muscle): ('front' | 'back')[] {
  return m.view === 'both' ? ['front', 'back'] : [m.view];
}
