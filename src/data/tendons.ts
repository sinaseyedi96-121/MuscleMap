import rawTendons from '../../data/tendons.json';
import { MUSCLE_REGIONS, type MuscleRegion } from '../schema/constants';
import type { Tendon, TendonLoad } from '../schema/tendon';

/** All tendons, in the order of data/tendons.json (validated at build time). */
export const TENDONS: readonly Tendon[] = rawTendons as unknown as Tendon[];

const byId = new Map(TENDONS.map((t) => [t.id, t]));
export const getTendon = (id: string): Tendon | undefined => byId.get(id);

export const tendonsByRegion = (): { region: MuscleRegion; tendons: Tendon[] }[] =>
  MUSCLE_REGIONS.map((region) => ({ region, tendons: TENDONS.filter((t) => t.region === region) })).filter((g) => g.tendons.length > 0);

/** Tendons an exercise is listed for, and how it loads them. */
export const tendonsOf = (exerciseId: string): { tendon: Tendon; kind: TendonLoad }[] =>
  TENDONS.flatMap((tendon) => tendon.exercises.filter((e) => e.id === exerciseId).map((e) => ({ tendon, kind: e.kind })));

/** Tendons attached to a muscle. */
export const tendonsOfMuscle = (muscleId: string): Tendon[] => TENDONS.filter((t) => t.muscles.includes(muscleId));
