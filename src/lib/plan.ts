/**
 * The personal weekly plan: exercises with sets (and optionally reps and load) per weekday, kept only in this
 * browser's localStorage (`musclemap.plan.v1`). Muscle coverage is a heuristic count of weekly sets, not a
 * physiological measurement: a set counts 1 for each primary muscle and 0.5 for each secondary muscle;
 * stabilizers are not counted.
 */
import { useSyncExternalStore } from 'react';
import type { Exercise } from '../schema/exercise';
import { findVariation, rolesOf } from './roles';

export const PLAN_KEY = 'musclemap.plan.v1';
export const DAYS = [0, 1, 2, 3, 4, 5, 6] as const; // Monday … Sunday
export type Day = (typeof DAYS)[number];
export type LoadUnit = 'kg' | 'lb';

export interface PlanEntry {
  id: string;
  exerciseId: string;
  day: Day;
  sets: number;
  reps?: number;
  /** The weight as it was typed, in `loadUnit`. It is converted only for display, so switching units loses nothing. */
  load?: number;
  /** Missing in plans saved before units were stored: those loads are read in the plan's own unit. */
  loadUnit?: LoadUnit;
  /** The chosen variation (its muscle roles are counted); missing = the exercise as shown. */
  variationId?: string;
}

export interface Plan {
  entries: PlanEntry[];
  unit: LoadUnit;
}

export const SET_LIMITS = { min: 1, max: 20 };
export const REP_LIMITS = { min: 1, max: 100 };
/** 1000 kg is about 2205 lb. */
export const LOAD_LIMITS = { kg: { min: 0, max: 1000 }, lb: { min: 0, max: 2205 } } as const;

const LB_PER_KG = 2.2046226218;
export function convertLoad(load: number, from: LoadUnit, to: LoadUnit): number {
  if (from === to) return load;
  return Math.round((from === 'kg' ? load * LB_PER_KG : load / LB_PER_KG) * 10) / 10;
}
/** The entry's load in the unit the plan is shown in. */
export const shownLoad = (e: PlanEntry, unit: LoadUnit): number | undefined => (e.load === undefined ? undefined : convertLoad(e.load, e.loadUnit ?? unit, unit));

const EMPTY: Plan = { entries: [], unit: 'kg' };

const clampInt = (v: unknown, lo: number, hi: number): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : undefined;
const clampNum = (v: unknown, lo: number, hi: number): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v * 10) / 10)) : undefined;

function parseLoad(v: unknown, loadUnit: LoadUnit): Pick<PlanEntry, 'load' | 'loadUnit'> {
  const load = clampNum(v, LOAD_LIMITS[loadUnit].min, LOAD_LIMITS[loadUnit].max);
  return load === undefined ? {} : { load, loadUnit };
}

/** Parse stored JSON defensively: drop anything malformed instead of failing. */
export function parsePlan(raw: string | null, known: (id: string) => boolean = () => true): Plan {
  if (!raw) return EMPTY;
  try {
    const v = JSON.parse(raw) as { entries?: unknown; unit?: unknown };
    const entries: PlanEntry[] = [];
    const unit: LoadUnit = v.unit === 'lb' ? 'lb' : 'kg';
    for (const e of Array.isArray(v.entries) ? v.entries : []) {
      if (!e || typeof e !== 'object') continue;
      const o = e as Record<string, unknown>;
      const day = clampInt(o.day, 0, 6);
      const sets = clampInt(o.sets, SET_LIMITS.min, SET_LIMITS.max);
      if (typeof o.id !== 'string' || typeof o.exerciseId !== 'string' || !known(o.exerciseId) || day === undefined || sets === undefined) continue;
      entries.push({
        id: o.id,
        exerciseId: o.exerciseId,
        day: day as Day,
        sets,
        reps: clampInt(o.reps, REP_LIMITS.min, REP_LIMITS.max),
        ...parseLoad(o.load, o.loadUnit === 'kg' || o.loadUnit === 'lb' ? o.loadUnit : unit),
        ...(typeof o.variationId === 'string' && o.variationId ? { variationId: o.variationId } : {}),
      });
    }
    return { entries, unit };
  } catch {
    return EMPTY;
  }
}

// ------------------------------------------------------------------------------------ store

let cachedRaw: string | null | undefined;
let cached: Plan = EMPTY;
/** True after a failed save: the plan then lives in memory, for this visit only. */
let memoryOnly = false;
let knownIds: (id: string) => boolean = () => true;
const listeners = new Set<() => void>();

/** Ignore stored entries for exercises the app no longer has. */
export function setKnownExercises(fn: (id: string) => boolean): void {
  knownIds = fn;
  cachedRaw = undefined;
}

function read(): Plan {
  if (memoryOnly) return cached;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(PLAN_KEY);
  } catch {
    /* storage blocked */
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = parsePlan(raw, knownIds);
  }
  return cached;
}

function write(plan: Plan): void {
  const raw = JSON.stringify(plan);
  try {
    window.localStorage.setItem(PLAN_KEY, raw);
    memoryOnly = false;
  } catch {
    memoryOnly = true; // storage blocked or full: the plan lasts for this visit only, and the page says so
  }
  cachedRaw = raw;
  cached = plan;
  for (const l of listeners) l();
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === PLAN_KEY || e.key === null) cb();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener('storage', onStorage);
  };
}

export const usePlan = (): Plan => useSyncExternalStore(subscribe, read, () => EMPTY);

/** True when the last change could not be saved in this browser. */
export const usePlanUnsaved = (): boolean => useSyncExternalStore(subscribe, () => memoryOnly, () => false);

/** The current plan outside React. */
export const currentPlan = (): Plan => read();

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export const planActions = {
  add(entry: Omit<PlanEntry, 'id'>): void {
    const p = read();
    write({ ...p, entries: [...p.entries, { ...entry, id: newId() }] });
  },
  update(id: string, patch: Partial<Omit<PlanEntry, 'id'>>): void {
    const p = read();
    write({ ...p, entries: p.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)) });
  },
  /** Put a removed entry back where it was. */
  restore(entry: PlanEntry, index: number): void {
    const p = read();
    if (p.entries.some((e) => e.id === entry.id)) return;
    write({ ...p, entries: [...p.entries.slice(0, index), entry, ...p.entries.slice(index)] });
  },
  /** Add the entries of a backup that are not in the plan yet. Nothing is replaced. Returns how many were added, or null when the text is not a backup. */
  importText(text: string): number | null {
    let looksRight = false;
    try {
      looksRight = Array.isArray((JSON.parse(text) as { entries?: unknown } | null)?.entries);
    } catch {
      /* not JSON */
    }
    if (!looksRight) return null;
    const p = read();
    const have = new Set(p.entries.map((e) => e.id));
    const fresh = parsePlan(text, knownIds).entries.filter((e) => !have.has(e.id) && Boolean(have.add(e.id)));
    if (fresh.length) write({ ...p, entries: [...p.entries, ...fresh] });
    return fresh.length;
  },
  remove(id: string): void {
    const p = read();
    write({ ...p, entries: p.entries.filter((e) => e.id !== id) });
  },
  clear(): void {
    write({ ...read(), entries: [] });
  },
  /** Changes how loads are shown. Loads saved without a unit are first fixed to the unit they were shown in. */
  setUnit(unit: LoadUnit): void {
    const p = read();
    write({ unit, entries: p.entries.map((e) => (e.load === undefined || e.loadUnit ? e : { ...e, loadUnit: p.unit })) });
  },
};

// ------------------------------------------------------------------------------------ coverage

export const PRIMARY_WEIGHT = 1;
export const SECONDARY_WEIGHT = 0.5;

export interface MuscleCoverage {
  /** Weighted weekly sets (heuristic). */
  sets: number;
  primarySets: number;
  secondarySets: number;
  exerciseIds: string[];
}

export function weeklyCoverage(entries: readonly PlanEntry[], getExercise: (id: string) => Exercise | undefined): Map<string, MuscleCoverage> {
  const out = new Map<string, MuscleCoverage>();
  const add = (muscle: string, sets: number, role: 'primary' | 'secondary', exId: string) => {
    const c = out.get(muscle) ?? { sets: 0, primarySets: 0, secondarySets: 0, exerciseIds: [] };
    if (role === 'primary') {
      c.primarySets += sets;
      c.sets += sets * PRIMARY_WEIGHT;
    } else {
      c.secondarySets += sets;
      c.sets += sets * SECONDARY_WEIGHT;
    }
    if (!c.exerciseIds.includes(exId)) c.exerciseIds.push(exId);
    out.set(muscle, c);
  };
  for (const e of entries) {
    const ex = getExercise(e.exerciseId);
    if (!ex) continue;
    for (const [m, role] of Object.entries(rolesOf(ex, findVariation(ex, e.variationId)))) if (role !== 'stabilizer') add(m, e.sets, role, ex.id);
  }
  return out;
}

/** Coverage bands of weighted weekly sets: 0 none, 1 light (< 4), 2 moderate (4–9), 3 high (10+). */
export const LEVEL_BOUNDS = [4, 10] as const;
export function coverageLevel(sets: number): 0 | 1 | 2 | 3 {
  if (sets <= 0) return 0;
  if (sets < LEVEL_BOUNDS[0]) return 1;
  if (sets < LEVEL_BOUNDS[1]) return 2;
  return 3;
}
