import rawPains from '../../data/pains.json';
import type { Pain } from '../schema/pain';

/** Common pains from head to toe, in the order of data/pains.json (validated at build time). */
export const PAINS: readonly Pain[] = rawPains as unknown as Pain[];

const byId = new Map(PAINS.map((p) => [p.id, p]));
export const getPain = (id: string): Pain | undefined => byId.get(id);

/** Pains for which this exercise has a gentler swap. */
export const painsWithSwapFor = (exerciseId: string): Pain[] => PAINS.filter((p) => p.swaps.some((s) => s.from === exerciseId));
