import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { coverageLevel, currentPlan, parsePlan, PLAN_KEY, planActions, shownLoad, weeklyCoverage, type PlanEntry } from '../../src/lib/plan';
import type { Exercise } from '../../src/schema/exercise';

const ex = (id: string, primary: string[], secondary: string[] = [], stabilizers: string[] = []) =>
  ({ id, muscles: { primary, secondary, stabilizers } }) as unknown as Exercise;
const lib = new Map([
  ['curl', ex('curl', ['biceps'], ['brachialis'], ['forearm'])],
  ['row', ex('row', ['lats'], ['biceps'])],
]);
const entry = (exerciseId: string, sets: number, day = 0): PlanEntry => ({ id: `${exerciseId}${day}`, exerciseId, day: day as PlanEntry['day'], sets });

describe('weekly muscle coverage', () => {
  it('counts primary sets as 1, secondary as ½, ignores stabilizers', () => {
    const c = weeklyCoverage([entry('curl', 3), entry('row', 4, 2)], (id) => lib.get(id));
    expect(c.get('biceps')).toMatchObject({ sets: 5, primarySets: 3, secondarySets: 4, exerciseIds: ['curl', 'row'] });
    expect(c.get('brachialis')?.sets).toBe(1.5);
    expect(c.get('lats')?.sets).toBe(4);
    expect(c.has('forearm')).toBe(false);
  });
  it('skips unknown exercises', () => {
    expect(weeklyCoverage([entry('gone', 3)], (id) => lib.get(id)).size).toBe(0);
  });
  it('bands the counted sets', () => {
    expect([0, 0.5, 3.5, 4, 9.5, 10, 30].map(coverageLevel)).toEqual([0, 1, 1, 2, 2, 3, 3]);
  });
});

describe('stored plan parsing', () => {
  it('drops malformed entries and clamps values', () => {
    const raw = JSON.stringify({
      unit: 'lb',
      entries: [
        { id: 'a', exerciseId: 'curl', day: 9, sets: 50, reps: 0, load: 12.345 },
        { id: 'b', exerciseId: 'curl', day: 1 },
        { id: 'c', exerciseId: 'gone', day: 1, sets: 3 },
        'junk',
      ],
    });
    const p = parsePlan(raw, (id) => lib.has(id));
    expect(p.unit).toBe('lb');
    expect(p.entries).toEqual([{ id: 'a', exerciseId: 'curl', day: 6, sets: 20, reps: 1, load: 12.3, loadUnit: 'lb' }]);
  });
  it('survives broken JSON', () => {
    expect(parsePlan('{oops')).toEqual({ entries: [], unit: 'kg' });
  });
});

describe('the saved plan', () => {
  let store: Record<string, string> = {};
  let blocked = false;
  beforeEach(() => {
    store = {};
    blocked = false;
    const fail = () => {
      if (blocked) throw new Error('blocked');
    };
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => (fail(), store[k] ?? null),
        setItem: (k: string, v: string) => (fail(), void (store[k] = v)),
      },
    });
    planActions.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('converts loads when the unit is switched, and back without drift', () => {
    planActions.add({ exerciseId: 'curl', day: 0, sets: 3, load: 100, loadUnit: 'kg' });
    planActions.add({ exerciseId: 'curl', day: 0, sets: 3, load: 5, loadUnit: 'lb' });
    const shown = () => currentPlan().entries.map((e) => shownLoad(e, currentPlan().unit));
    planActions.setUnit('lb');
    expect(shown()).toEqual([220.5, 5]);
    planActions.setUnit('kg');
    expect(shown()).toEqual([100, 2.3]);
    planActions.setUnit('lb');
    expect(shown()).toEqual([220.5, 5]);
    planActions.setUnit('kg');
  });
  it('reads old entries without a unit in the unit they were shown in, and leaves the number alone', () => {
    store[PLAN_KEY] = JSON.stringify({ unit: 'lb', entries: [{ id: 'old', exerciseId: 'curl', day: 0, sets: 3, load: 100 }] });
    expect(shownLoad(currentPlan().entries[0], 'lb')).toBe(100);
    planActions.setUnit('kg');
    expect(shownLoad(currentPlan().entries[0], 'kg')).toBe(45.4);
  });
  it('keeps the plan for the visit when storage is blocked, and saves again once it can', () => {
    blocked = true;
    planActions.add({ exerciseId: 'curl', day: 0, sets: 3 });
    planActions.add({ exerciseId: 'row', day: 1, sets: 2 });
    expect(currentPlan().entries).toHaveLength(2);
    blocked = false;
    planActions.add({ exerciseId: 'row', day: 2, sets: 2 });
    expect(JSON.parse(store[PLAN_KEY]).entries).toHaveLength(3);
  });
  it('puts a removed entry back in its place', () => {
    for (const day of [0, 1, 2] as const) planActions.add({ exerciseId: 'curl', day, sets: 3 });
    const before = currentPlan().entries;
    planActions.remove(before[1].id);
    planActions.restore(before[1], 1);
    expect(currentPlan().entries).toEqual(before);
  });
  it('imports a backup without replacing or duplicating anything', () => {
    planActions.add({ exerciseId: 'curl', day: 0, sets: 3 });
    const backup = JSON.stringify(currentPlan());
    expect(planActions.importText(backup)).toBe(0);
    planActions.clear();
    planActions.add({ exerciseId: 'row', day: 3, sets: 4 });
    expect(planActions.importText(backup)).toBe(1);
    expect(currentPlan().entries.map((e) => e.exerciseId)).toEqual(['row', 'curl']);
    expect(planActions.importText('hello')).toBeNull();
    expect(planActions.importText('null')).toBeNull();
  });
});

describe('coverage of a chosen variation', () => {
  it('counts the roles of the variation; unlisted muscles keep their role', () => {
    const e = { ...ex('wc', ['flexors'], ['brachialis']), variations: [{ id: 'down', emphasis: { primary: ['extensors'], secondary: ['flexors'] } }] } as unknown as Exercise;
    const c = weeklyCoverage([{ ...entry('wc', 4), variationId: 'down' }], () => e);
    expect(c.get('extensors')?.sets).toBe(4);
    expect(c.get('flexors')?.sets).toBe(2);
    expect(c.get('brachialis')?.sets).toBe(2);
    expect(weeklyCoverage([{ ...entry('wc', 4), variationId: 'gone' }], () => e).get('flexors')?.sets).toBe(4);
  });
});
