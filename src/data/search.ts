/** Text search and filters for #/exercises. The filter state lives in the hash query, so it can be shared. */
import { EQUIPMENT, EXERCISE_REGIONS, type Equipment, type ExerciseRegion, type Role } from '../schema/constants';
import type { Exercise } from '../schema/exercise';
import type { Muscle } from '../schema/muscle';
import { EXERCISES, roleOf } from './exercises';
import { variationUsesOf } from './indexes';
import { MUSCLES, getMuscle } from './muscles';
import { PAINS } from './pains';
import type { Pain } from '../schema/pain';
import { TENDONS } from './tendons';
import type { Tendon } from '../schema/tendon';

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
const words = (s: string) => s.split(' ').filter(Boolean);
/** "curls" → "curl": the shorter token still matches the start of a word. */
const stem = (t: string) => (t.length > 3 && t.endsWith('s') && !t.endsWith('ss') ? t.slice(0, -1) : t);

/** Gym shorthand → the word it stands for. */
const SHORT: Record<string, string> = { db: 'dumbbell', bb: 'barbell', kb: 'kettlebell', bw: 'bodyweight', ez: 'ez', ext: 'extension', tri: 'triceps', bi: 'biceps' };

/** What people type when they mean a body part, not an exercise name. */
interface BodyPart {
  region?: ExerciseRegion;
  muscles?: string[];
}
const TRICEPS = ['triceps-long-head', 'triceps-lateral-head', 'triceps-medial-head'];
const BICEPS = ['biceps-long-head', 'biceps-short-head'];
const QUADS = ['rectus-femoris', 'vastus-lateralis', 'vastus-medialis', 'vastus-intermedius'];
const HAMS = ['biceps-femoris-long-head', 'biceps-femoris-short-head', 'semitendinosus', 'semimembranosus'];
const TRAPS = ['trapezius-upper', 'trapezius-middle', 'trapezius-lower'];
const DELTS = ['deltoid-anterior', 'deltoid-lateral', 'deltoid-posterior'];
const ABS = ['rectus-abdominis', 'external-oblique', 'internal-oblique', 'transversus-abdominis'];
const GLUTES = ['gluteus-maximus', 'gluteus-medius', 'gluteus-minimus'];
const ADDUCTORS = ['adductor-magnus', 'adductor-longus', 'adductor-brevis', 'gracilis', 'pectineus'];
const CALVES = ['gastrocnemius-medial', 'gastrocnemius-lateral', 'soleus'];
const FOREARMS = ['wrist-flexors', 'wrist-extensors', 'brachioradialis'];
const CUFF = ['supraspinatus', 'infraspinatus', 'teres-minor', 'subscapularis'];
const BODY: Record<string, BodyPart> = {};
const body = (names: string, part: BodyPart) => {
  for (const n of names.split(',')) BODY[n.trim()] = part;
};
body('chest, chest day, pecs, pec, push day', { region: 'chest' });
body('back, back day, pull day', { region: 'back' });
body('shoulders, shoulder, shoulder day, delts, delt', { region: 'shoulders', muscles: DELTS });
body('arms, arm, arm day', { region: 'arms' });
body('legs, leg, leg day', { region: 'legs' });
body('core, core day', { region: 'core' });
body('abs, ab, six pack, sixpack, stomach, belly', { muscles: ABS });
body('obliques, oblique', { muscles: ['external-oblique', 'internal-oblique'] });
body('lats, lat', { muscles: ['latissimus-dorsi'] });
body('traps, trap', { muscles: TRAPS });
body('lower back, spinal erectors', { muscles: ['erector-spinae'] });
body('biceps, bicep', { muscles: BICEPS });
body('triceps, tricep', { muscles: TRICEPS });
body('forearms, forearm, grip', { muscles: FOREARMS });
body('quads, quad, quadriceps', { muscles: QUADS });
body('hamstrings, hamstring, hams', { muscles: HAMS });
body('glutes, glute, butt, booty', { muscles: GLUTES });
body('calves, calf', { muscles: CALVES });
body('shins, shin', { muscles: ['tibialis-anterior'] });
body('adductors, adductor, inner thigh, inner thighs, groin', { muscles: ADDUCTORS });
body('hip flexors, hip flexor', { muscles: ['iliopsoas', 'rectus-femoris', 'tensor-fasciae-latae', 'sartorius'] });
body('rotator cuff, cuff', { muscles: CUFF });
body('rear delts, rear delt', { muscles: ['deltoid-posterior'] });
body('side delts, side delt', { muscles: ['deltoid-lateral'] });
body('front delts, front delt', { muscles: ['deltoid-anterior'] });
body('upper chest', { muscles: ['pectoralis-major-clavicular'] });

/** The longest body part named in the query, and the words left over ("glutes machine" → glutes + machine). */
function splitBody(nq: string): { part: BodyPart; rest: string[] } | null {
  const w = words(nq);
  for (let len = Math.min(3, w.length); len > 0; len--) {
    for (let i = 0; i + len <= w.length; i++) {
      const part = BODY[w.slice(i, i + len).join(' ')];
      if (part) return { part, rest: [...w.slice(0, i), ...w.slice(i + len)] };
    }
  }
  return null;
}

/** Everyday lifts: listed first when several exercises match a word equally well. */
const STAPLES = new Set([
  'barbell-bench-press', 'dumbbell-bench-press', 'incline-barbell-bench-press', 'push-up', 'pull-up', 'lat-pulldown', 'barbell-bent-over-row',
  'seated-cable-row', 'one-arm-dumbbell-row', 'conventional-deadlift', 'romanian-deadlift', 'barbell-back-squat', 'leg-press', 'leg-curl', 'leg-extension',
  'walking-lunge', 'barbell-hip-thrust', 'standing-calf-raise', 'barbell-overhead-press', 'dumbbell-lateral-raise', 'barbell-curl', 'dumbbell-curl',
  'cable-triceps-pushdown', 'lying-triceps-extension', 'plank', 'crunch', 'barbell-shrug',
]);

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
  /** Name, aliases, equipment, body region and variation names: for queries that mix them ("cable chest fly"). */
  all: string;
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
  all: normalize([ex.name, ...ex.aliases, ...ex.equipment, ex.region, ...ex.variations.map((v) => v.label)].join(' ')),
  primary: muscleText(ex.muscles.primary),
  secondary: muscleText(ex.muscles.secondary),
}));

/** Every token starts a word of the text; "skullcrusher" also finds "skull crusher". */
function matches(text: string, tokens: string[], whole: string): boolean {
  if (!text) return false;
  const w = words(text);
  if (whole.length > 3 && w.some((_, i) => w.slice(i).join('').startsWith(whole))) return true;
  return tokens.length > 0 && tokens.every((t) => w.some((x) => x.startsWith(t)) || (SHORT[t] !== undefined && w.includes(SHORT[t])));
}

/** Words of all names, aliases and muscles, for correcting a typo. */
const VOCAB = new Set([
  ...docs.flatMap((d) => [...words(d.all), ...words(d.primary), ...words(d.secondary)]),
  ...Object.keys(BODY).flatMap(words),
].filter((w) => w.length > 3));

/** Edits between two words; swapping two neighboring letters counts once. */
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

/** The query with unknown words replaced by the closest known one, or null when nothing is close. */
export function correctQuery(q: string): string | null {
  let changed = false;
  const fixed = words(normalize(q)).map((t) => {
    if (t.length < 4 || [...VOCAB].some((v) => v.startsWith(stem(t)))) return t;
    let best = '';
    let bestD = t.length >= 8 ? 3 : 2; // allow 2 edits in long words, 1 in short ones
    for (const v of VOCAB) {
      if (Math.abs(v.length - t.length) >= bestD) continue;
      const d = distance(t, v);
      if (d < bestD) [best, bestD] = [v, d];
    }
    if (best) changed = true;
    return best || t;
  });
  return changed ? fixed.join(' ') : null;
}

export interface Result {
  exercise: Exercise;
  /** Role of the filtered muscle in this exercise. */
  role?: Role;
  /** The filtered muscle only gets this role in one variation: its label. */
  via?: string;
  score: number;
}

const ROLE_RANK: Record<Role, number> = { primary: 0, secondary: 1, stabilizer: 2 };

function textScore(d: Doc, nq: string): number {
  const tokens = words(nq).map(stem);
  const whole = compact(nq);
  const staple = STAPLES.has(d.ex.id) ? 5 : 0;
  if (d.name === nq || d.aliases.includes(nq)) return 120 + staple;
  if (matches(d.name, tokens, whole)) return 80 + staple;
  if (d.aliases.some((a) => matches(a, tokens, whole))) return 78 + staple;
  if (matches(d.all, tokens, whole)) return 50 + staple;
  if (matches(d.primary, tokens, whole)) return 30 + staple;
  if (matches(d.secondary, tokens, whole)) return 20 + staple;
  return 0;
}

function bodyScore(d: Doc, split: NonNullable<ReturnType<typeof splitBody>>): number {
  const { part, rest } = split;
  if (rest.length && !matches(d.all, rest.map(stem), compact(rest.join(' ')))) return 0;
  const staple = STAPLES.has(d.ex.id) ? 5 : 0;
  // A pure body-part query ranks what trains it above names that happen to contain the word.
  const top = rest.length ? 60 : 100;
  const main = part.muscles?.filter((id) => d.ex.muscles.primary.includes(id)).length ?? 0;
  if (part.region === d.ex.region || main) return top + staple + Math.min(4, main);
  if (part.muscles?.some((id) => d.ex.muscles.secondary.includes(id))) return 20 + staple;
  return 0;
}

function run(f: Filters, nq: string): Result[] {
  const split = nq ? splitBody(nq) : null;
  const pure = split !== null && split.rest.length === 0;
  const out: Result[] = [];
  for (const d of docs) {
    const ex = d.ex;
    if (f.equipment.length && !ex.equipment.some((e) => f.equipment.includes(e))) continue;
    if (f.region.length && !f.region.includes(ex.region)) continue;
    if (f.level.length && !f.level.includes(ex.difficulty)) continue;
    let role = f.muscle ? roleOf(ex, f.muscle) : undefined;
    let via: string | undefined;
    if (f.muscle) {
      const use = variationUsesOf(f.muscle).find((u) => u.exercise.id === ex.id);
      if (use && !role) [role, via] = [use.role, use.variation.label];
      if (!role) continue;
    }
    let score = 1;
    if (nq) {
      if (pure) {
        // "lats": what trains the lats, first the lifts named after them. Never "lateral raise".
        const named = [d.name, ...d.aliases].some((n) => words(n).some((w) => w === nq || w === stem(nq)));
        const trains = bodyScore(d, split);
        score = trains + (named && trains >= 100 ? 10 : 0);
      } else {
        score = Math.max(textScore(d, nq), split ? bodyScore(d, split) : 0);
      }
      if (!score) continue;
    }
    out.push({ exercise: ex, role, via, score });
  }
  return out.sort(
    (a, b) =>
      (a.role && b.role ? ROLE_RANK[a.role] - ROLE_RANK[b.role] : 0) ||
      b.score - a.score ||
      a.exercise.name.localeCompare(b.exercise.name),
  );
}

export function searchExercises(f: Filters): Result[] {
  const nq = normalize(f.q);
  const hits = run(f, nq);
  if (hits.length || !nq) return hits;
  const fixed = correctQuery(nq);
  return fixed ? run(f, fixed) : hits;
}

/** Muscles whose names match the query (shown as shortcuts above the results). */
export function searchMuscles(q: string, limit = 6): Muscle[] {
  const find = (nq: string): Muscle[] => {
    const part = BODY[nq]?.muscles;
    if (part) return part.map((id) => getMuscle(id)).filter((m): m is Muscle => !!m);
    const tokens = words(nq).map(stem);
    return MUSCLES.filter((m) => matches(normalize(`${m.commonName} ${m.anatomicalName} ${m.parentGroup}`), tokens, compact(nq)));
  };
  const nq = normalize(q);
  if (nq.length < 3 && !BODY[nq]) return [];
  const hits = find(nq);
  const fixed = hits.length ? null : correctQuery(nq);
  return (fixed ? find(fixed) : hits).slice(0, limit);
}

/** Tendons whose name matches the text ("achilles", "tennis elbow"). "tendon" alone lists them all. */
export function searchTendons(q: string): Tendon[] {
  const tokens = words(normalize(q)).map(stem);
  if (!tokens.length || compact(tokens.join('')).length < 3) return [];
  return TENDONS.filter((t) => {
    const hay = words(normalize(`${t.name} ${t.anatomicalName} tendon`));
    return tokens.every((k) => hay.some((w) => w.startsWith(k)));
  });
}

/** Pain guides for "knee pain", "tennis elbow", "shin splints". A body part alone ("knee") is an exercise search. */
export function searchPains(q: string): Pain[] {
  const nq = normalize(q);
  const tokens = words(nq).map(stem);
  if (nq === 'pain' || nq === 'pains' || nq === 'injury' || nq === 'injuries') return [...PAINS];
  if (compact(nq).length < 4) return [];
  return PAINS.filter((p) =>
    [p.name, ...p.aliases].some((name) => {
      const n = normalize(name);
      const hay = words(n);
      const asksPain = tokens.some((t) => /^(pain|sore|ache|hurt|stiff)/.test(t));
      const core = tokens.filter((t) => !/^(pain|sore|ache|hurt|stiff|my|in|the)/.test(t));
      if (asksPain) return core.length > 0 && core.every((t) => hay.some((w) => w.startsWith(t)));
      return !/pain|sore/.test(n) && nq.length >= 5 && n.startsWith(nq);
    }),
  );
}
