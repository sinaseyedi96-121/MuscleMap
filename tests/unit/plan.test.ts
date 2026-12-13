import { describe, expect, it } from 'vitest';
import { coverageLevel, parsePlan, weeklyCoverage, type PlanEntry } from '../../src/lib/plan';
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
    expect(p.entries).toEqual([{ id: 'a', exerciseId: 'curl', day: 6, sets: 20, reps: 1, load: 12.3 }]);
  });
  it('survives broken JSON', () => {
    expect(parsePlan('{oops')).toEqual({ entries: [], unit: 'kg' });
  });
});
