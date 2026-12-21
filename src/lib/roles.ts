/**
 * The one place that decides which role each muscle has in a given setup of an exercise, so the figures, the search,
 * the muscle pages and the weekly plan always agree.
 */
import type { Exercise, Variation } from '../schema/exercise';
import type { Role } from '../schema/constants';

export type Roles = Record<string, Role>;

const RANK: Record<Role, number> = { primary: 3, secondary: 2, stabilizer: 1 };
export const rankOf = (r: Role | undefined): number => (r ? RANK[r] : 0);

export const findVariation = (ex: Exercise, id: string | undefined): Variation | undefined =>
  id ? ex.variations?.find((v) => v.id === id) : undefined;

/** True when a variation is the exercise exactly as its main animation shows it. */
export function isStandard(ex: Exercise, v: Variation): boolean {
  const a = ex.media.animation;
  return Boolean(a && v.animation && a.start === v.animation.start && a.end === v.animation.end && !v.shift);
}

/** Variations that differ from the exercise as shown: the choices next to "Standard setup". */
export const otherSetups = (ex: Exercise): Variation[] => ex.variations.filter((v) => !isStandard(ex, v));

/** Muscle id → role. A muscle the variation does not list keeps the role it has in the exercise. */
export function rolesOf(ex: Exercise, v?: Variation): Roles {
  const out: Roles = {};
  for (const id of ex.muscles.stabilizers) out[id] = 'stabilizer';
  for (const id of ex.muscles.secondary) out[id] = 'secondary';
  for (const id of ex.muscles.primary) out[id] = 'primary';
  if (v) {
    for (const id of v.emphasis.secondary) out[id] = 'secondary';
    for (const id of v.emphasis.primary) out[id] = 'primary';
  }
  return out;
}

export const idsWithRole = (roles: Roles, role: Role): string[] => Object.keys(roles).filter((id) => roles[id] === role);

export interface SetupDiff {
  /** Muscles whose role is different. */
  roles: { id: string; from?: Role; to?: Role }[];
  /** Same role, but setup B asks a bit more / less of the muscle than setup A. */
  more: string[];
  less: string[];
  /** Primary muscles in both setups. */
  samePrimary: string[];
}

/** What changes when you switch from setup A to setup B (undefined = the exercise as shown). */
export function compareSetups(ex: Exercise, a?: Variation, b?: Variation): SetupDiff {
  const ra = rolesOf(ex, a);
  const rb = rolesOf(ex, b);
  const shift = (v: Variation | undefined, id: string) => (v?.shift?.more.includes(id) ? 1 : v?.shift?.less.includes(id) ? -1 : 0);
  const out: SetupDiff = { roles: [], more: [], less: [], samePrimary: [] };
  for (const id of new Set([...Object.keys(ra), ...Object.keys(rb)])) {
    if (ra[id] !== rb[id]) {
      out.roles.push({ id, from: ra[id], to: rb[id] });
      continue;
    }
    if (ra[id] === 'primary') out.samePrimary.push(id);
    const d = shift(b, id) - shift(a, id);
    if (d > 0) out.more.push(id);
    else if (d < 0) out.less.push(id);
  }
  out.roles.sort((x, y) => Math.max(rankOf(y.from), rankOf(y.to)) - Math.max(rankOf(x.from), rankOf(x.to)));
  return out;
}

export interface Substitute {
  exercise: Exercise;
  /** 0 to 1: how much of the same work it does. */
  score: number;
  /** Main muscles of the original that the substitute does not train as primary or secondary. */
  misses: string[];
  /** Main muscles of the substitute that the original does not train as primary or secondary. */
  adds: string[];
  sameFamily: boolean;
}

/** Exercises that train the same muscles, best match first. */
export function substitutesFor(ex: Exercise, all: readonly Exercise[], minScore = 0.3): Substitute[] {
  const weight = (r: Role | undefined) => (r === 'primary' ? 3 : r === 'secondary' ? 1 : 0);
  const mine = rolesOf(ex);
  const out: Substitute[] = [];
  for (const other of all) {
    if (other.id === ex.id) continue;
    const theirs = rolesOf(other);
    let shared = 0;
    let total = 0;
    for (const id of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
      shared += Math.min(weight(mine[id]), weight(theirs[id]));
      total += Math.max(weight(mine[id]), weight(theirs[id]));
    }
    const sameFamily = Boolean(ex.family && ex.family === other.family);
    const score = total ? shared / total : 0;
    // A substitute must share a main muscle, not just helpers.
    if (score < minScore || !ex.muscles.primary.some((id) => theirs[id] === 'primary')) continue;
    out.push({
      exercise: other,
      score,
      sameFamily,
      misses: ex.muscles.primary.filter((id) => weight(theirs[id]) === 0),
      adds: other.muscles.primary.filter((id) => weight(mine[id]) === 0),
    });
  }
  const key = (s: Substitute) => s.score + (s.sameFamily ? 0.15 : 0);
  return out.sort((a, b) => key(b) - key(a) || a.exercise.name.localeCompare(b.exercise.name));
}
