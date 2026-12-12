/**
 * Exercises are discovered with import.meta.glob, so adding data/exercises/<id>.json is enough.
 * The build validates every file (scripts/validate.ts). At runtime we only guard against files that
 * are half-written during development, and drop muscle ids that do not exist, so a page never crashes.
 */
import { EXERCISE_REGIONS, type Role } from '../schema/constants';
import type { Exercise, Mistake, Variation } from '../schema/exercise';
import { getMuscle } from './muscles';

const modules = import.meta.glob<unknown>('../../data/exercises/*.json', { eager: true, import: 'default' });

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const strArr = (v: unknown): string[] => (Array.isArray(v) ? v.filter(isStr) : []);
const knownMuscles = (v: unknown): string[] => [...new Set(strArr(v).filter((id) => getMuscle(id)))];

function cleanVariation(v: unknown): Variation | null {
  if (!isObj(v) || !isStr(v.id) || !isStr(v.label) || !isObj(v.emphasis)) return null;
  const primary = knownMuscles(v.emphasis.primary);
  const secondary = knownMuscles(v.emphasis.secondary).filter((id) => !primary.includes(id));
  return {
    ...(v as unknown as Variation),
    explanation: isStr(v.explanation) ? v.explanation : '',
    evidenceNote: isStr(v.evidenceNote) ? v.evidenceNote : '',
    evidence: (['strong', 'moderate', 'limited', 'anecdotal'] as const).find((e) => e === v.evidence) ?? 'anecdotal',
    sources: Array.isArray(v.sources) ? (v.sources as Variation['sources'])?.filter((s) => isObj(s) && isStr(s.citation)) : undefined,
    emphasis: { primary, secondary },
  };
}

function cleanMistake(m: unknown): Mistake | null {
  if (!isObj(m) || !isStr(m.id) || !isStr(m.title) || !isStr(m.joint)) return null;
  if (!isStr(m.figureWrong) || !isStr(m.figureRight)) return null;
  return { ...(m as unknown as Mistake), whyRisky: isStr(m.whyRisky) ? m.whyRisky : '', fix: isStr(m.fix) ? m.fix : '' };
}

function clean(raw: unknown): Exercise | null {
  if (!isObj(raw) || !isStr(raw.id) || !isStr(raw.name)) return null;
  const steps = isObj(raw.steps) ? raw.steps : {};
  const muscles = isObj(raw.muscles) ? raw.muscles : {};
  const cues = isObj(raw.cues) ? raw.cues : {};
  const media = isObj(raw.media) ? raw.media : {};
  const primary = knownMuscles(muscles.primary);
  const secondary = knownMuscles(muscles.secondary).filter((id) => !primary.includes(id));
  const stabilizers = knownMuscles(muscles.stabilizers).filter((id) => !primary.includes(id) && !secondary.includes(id));
  if (primary.length === 0) return null;
  const difficulty = raw.difficulty === 2 || raw.difficulty === 3 ? raw.difficulty : 1;
  const region = EXERCISE_REGIONS.find((r) => r === raw.region) ?? 'core';
  const anim = isObj(media.animation) && isStr(media.animation.start) && isStr(media.animation.end) ? media.animation : undefined;
  return {
    ...(raw as unknown as Exercise),
    aliases: strArr(raw.aliases),
    family: isStr(raw.family) ? raw.family : undefined,
    equipment: strArr(raw.equipment) as Exercise['equipment'],
    region,
    difficulty,
    summary: isStr(raw.summary) ? raw.summary : '',
    steps: { beginner: strArr(steps.beginner), advanced: strArr(steps.advanced) },
    muscles: { primary, secondary, stabilizers },
    variations: (Array.isArray(raw.variations) ? raw.variations : []).map(cleanVariation).filter((v): v is Variation => v !== null),
    variationNote: isStr(raw.variationNote) ? raw.variationNote : undefined,
    mistakes: (Array.isArray(raw.mistakes) ? raw.mistakes : []).map(cleanMistake).filter((m): m is Mistake => m !== null),
    cues: { back: strArr(cues.back), shoulders: strArr(cues.shoulders), knees: strArr(cues.knees), other: strArr(cues.other) },
    media: {
      // Keep the other media fields (cover, handsFirst); only photos and animation need checking.
      ...(media as unknown as Exercise['media']),
      photos: Array.isArray(media.photos) ? (media.photos as Exercise['media']['photos']).filter((p) => isObj(p) && isStr(p.src)) : [],
      animation: anim as Exercise['media']['animation'],
    },
    detailRegion: (isStr(raw.detailRegion) ? raw.detailRegion : 'upper-arm') as Exercise['detailRegion'],
  };
}

const regionOrder = (r: string) => EXERCISE_REGIONS.indexOf(r as (typeof EXERCISE_REGIONS)[number]);

/** All usable exercises, sorted by body region (chest first) and then by name. */
export const EXERCISES: readonly Exercise[] = Object.entries(modules)
  .map(([path, data]) => {
    const ex = clean(data);
    if (!ex && import.meta.env.DEV) console.warn(`[MuscleMap] skipped ${path}: not a usable exercise yet`);
    return ex;
  })
  .filter((e): e is Exercise => e !== null)
  .filter((e, i, all) => all.findIndex((o) => o.id === e.id) === i)
  .sort((a, b) => regionOrder(a.region) - regionOrder(b.region) || a.name.localeCompare(b.name));

const byId = new Map(EXERCISES.map((e) => [e.id, e]));
export const getExercise = (id: string): Exercise | undefined => byId.get(id);

/** Other exercises of the same movement family (same movement, other equipment or setup). */
export const familyOf = (ex: Exercise): Exercise[] => (ex.family ? EXERCISES.filter((e) => e.family === ex.family && e.id !== ex.id) : []);

/** Muscle id → role in this exercise. */
export function roleMap(ex: Exercise): Record<string, Role> {
  const map: Record<string, Role> = {};
  for (const id of ex.muscles.stabilizers) map[id] = 'stabilizer';
  for (const id of ex.muscles.secondary) map[id] = 'secondary';
  for (const id of ex.muscles.primary) map[id] = 'primary';
  return map;
}

export function roleOf(ex: Exercise, muscleId: string): Role | undefined {
  if (ex.muscles.primary.includes(muscleId)) return 'primary';
  if (ex.muscles.secondary.includes(muscleId)) return 'secondary';
  if (ex.muscles.stabilizers.includes(muscleId)) return 'stabilizer';
  return undefined;
}

/** Muscle ids of one role (the data uses "stabilizers" for the list, "stabilizer" for the role). */
export function musclesWithRole(ex: Exercise, role: Role): string[] {
  return role === 'stabilizer' ? ex.muscles.stabilizers : ex.muscles[role];
}
