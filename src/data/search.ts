/** Text search and filters for #/exercises. The filter state lives in the hash query, so it can be shared. */
import { EQUIPMENT, EXERCISE_REGIONS, type Equipment, type ExerciseRegion, type Role } from '../schema/constants';
import type { Exercise } from '../schema/exercise';
import type { Muscle } from '../schema/muscle';
import { EXERCISES, roleOf } from './exercises';
import { MUSCLES, getMuscle } from './muscles';

export type Level = 1 | 2 | 3;
export interface Filters {
  q: string;
  muscle: string;
  equipment: Equipment[];
  region: ExerciseRegion[];
  level: Level[];
}

export const EMPTY_FILTERS: Filters = { q: '', muscle: '', equipment: [], region: [], level: [] };

/** Lowercase, no accents, punctuation as spaces ("Pull-up / chin-up" → "pull up chin up"). */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
const compact = (s: string) => s.replace(/ /g, '');
/** "curls" → "curl", "lats" → "lat": a shorter token still matches as a substring. */
const stem = (t: string) => (t.length > 3 && t.endsWith('s') ? t.slice(0, -1) : t);

const list = <T extends string>(v: string | null, allowed: readonly T[]): T[] =>
  (v ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s): s is T => (allowed as readonly string[]).includes(s));

export function parseFilters(p: URLSearchParams): Filters {
  const muscle = p.get('muscle') ?? '';
  return {
    q: p.get('q') ?? '',
    muscle: getMuscle(muscle) ? muscle : '',
    equipment: list(p.get('equipment'), EQUIPMENT),
    region: list(p.get('region'), EXERCISE_REGIONS),
    level: list(p.get('level'), ['1', '2', '3'] as const).map(Number) as Level[],
  };
}

export function filtersToQuery(f: Filters): string {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set('q', f.q);
  if (f.muscle) p.set('muscle', f.muscle);
  if (f.equipment.length) p.set('equipment', f.equipment.join(','));
  if (f.region.length) p.set('region', f.region.join(','));
  if (f.level.length) p.set('level', [...f.level].sort().join(','));
  const s = p.toString().replace(/%2C/g, ',');
  return s ? `?${s}` : '';
}

export const activeFilterCount = (f: Filters) => (f.muscle ? 1 : 0) + f.equipment.length + f.region.length + f.level.length;

interface Doc {
  ex: Exercise;
  name: string;
  aliases: string[];
  primary: string;
  secondary: string;
}
const muscleText = (ids: string[]) =>
  normalize(
    ids
      .map((id) => getMuscle(id))
      .filter((m): m is Muscle => !!m)
      .map((m) => `${m.commonName} ${m.anatomicalName} ${m.parentGroup}`)
      .join(' '),
  );
const docs: Doc[] = EXERCISES.map((ex) => ({
  ex,
  name: normalize(ex.name),
  aliases: ex.aliases.map(normalize),
  primary: muscleText(ex.muscles.primary),
  secondary: muscleText(ex.muscles.secondary),
}));

/** Every token must appear in the text (with or without spaces, so "skullcrusher" finds "skull crusher"). */
function matches(text: string, tokens: string[], whole: string): boolean {
  if (!text) return false;
  const c = compact(text);
  if (whole.length > 2 && c.includes(whole)) return true;
  return tokens.every((t) => text.includes(t) || c.includes(t));
}

export interface Result {
  exercise: Exercise;
  /** Role of the filtered muscle in this exercise. */
  role?: Role;
  score: number;
}

const ROLE_RANK: Record<Role, number> = { primary: 0, secondary: 1, stabilizer: 2 };

export function searchExercises(f: Filters): Result[] {
  const nq = normalize(f.q);
  const tokens = nq.split(' ').filter(Boolean).map(stem);
  const whole = compact(nq);
  const out: Result[] = [];
  for (const d of docs) {
    const ex = d.ex;
    if (f.equipment.length && !ex.equipment.some((e) => f.equipment.includes(e))) continue;
    if (f.region.length && !f.region.includes(ex.region)) continue;
    if (f.level.length && !f.level.includes(ex.difficulty)) continue;
    const role = f.muscle ? roleOf(ex, f.muscle) : undefined;
    if (f.muscle && !role) continue;
    let score = 1;
    if (tokens.length) {
      if (d.name.startsWith(nq)) score = 100;
      else if (matches(d.name, tokens, whole)) score = 80;
      else if (d.aliases.some((a) => a === nq)) score = 75;
      else if (d.aliases.some((a) => matches(a, tokens, whole))) score = 60;
      else if (matches(d.primary, tokens, whole)) score = 30;
      else if (matches(d.secondary, tokens, whole)) score = 20;
      else continue;
    }
    out.push({ exercise: ex, role, score });
  }
  return out.sort(
    (a, b) =>
      b.score - a.score ||
      (a.role && b.role ? ROLE_RANK[a.role] - ROLE_RANK[b.role] : 0) ||
      a.exercise.name.localeCompare(b.exercise.name),
  );
}

/** Muscles whose names match the query (shown as shortcuts above the results). */
export function searchMuscles(q: string, limit = 6): Muscle[] {
  const nq = normalize(q);
  if (nq.length < 3) return [];
  const tokens = nq.split(' ').filter(Boolean).map(stem);
  const whole = compact(nq);
  return MUSCLES.filter((m) => matches(normalize(`${m.commonName} ${m.anatomicalName} ${m.parentGroup}`), tokens, whole)).slice(0, limit);
}
