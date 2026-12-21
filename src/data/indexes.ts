/** Indexes built once at startup from whatever exercise files exist. */
import { ROLES, type Role } from '../schema/constants';
import type { Exercise, Variation } from '../schema/exercise';
import { rankOf, rolesOf } from '../lib/roles';
import { EXERCISES, musclesWithRole } from './exercises';

export type MuscleUsage = Record<Role, Exercise[]>;

const usage = new Map<string, MuscleUsage>();
for (const ex of EXERCISES) {
  for (const role of ROLES) {
    for (const id of musclesWithRole(ex, role)) {
      let u = usage.get(id);
      if (!u) usage.set(id, (u = { primary: [], secondary: [], stabilizer: [] }));
      u[role].push(ex);
    }
  }
}

const EMPTY: MuscleUsage = { primary: [], secondary: [], stabilizer: [] };

/** Exercises that train a muscle, grouped by the muscle's role in them. */
export const usageOf = (muscleId: string): MuscleUsage => usage.get(muscleId) ?? EMPTY;

export interface VariationUse {
  exercise: Exercise;
  variation: Variation;
  role: Role;
}
const viaVariation = new Map<string, VariationUse[]>();
for (const exercise of EXERCISES) {
  const base = rolesOf(exercise);
  for (const variation of exercise.variations) {
    for (const [id, role] of Object.entries(rolesOf(exercise, variation))) {
      if (rankOf(role) <= rankOf(base[id])) continue;
      const list = viaVariation.get(id) ?? [];
      list.push({ exercise, variation, role });
      viaVariation.set(id, list);
    }
  }
}

/** Variations in which a muscle does more than in the exercise as shown (a higher role), main workers first. */
export const variationUsesOf = (muscleId: string): VariationUse[] =>
  [...(viaVariation.get(muscleId) ?? [])].sort((a, b) => rankOf(b.role) - rankOf(a.role) || a.exercise.name.localeCompare(b.exercise.name));

/** Number of exercises that use the muscle in any role. */
export function usageCount(muscleId: string): number {
  const u = usageOf(muscleId);
  return u.primary.length + u.secondary.length + u.stabilizer.length;
}

/** Exercises per exercise region (for the home page shortcuts). */
export function countByRegion(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const ex of EXERCISES) out[ex.region] = (out[ex.region] ?? 0) + 1;
  return out;
}
