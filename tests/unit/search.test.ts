import { describe, expect, it } from 'vitest';
import { EMPTY_FILTERS, searchExercises, searchMuscles } from '../../src/data/search';

const ids = (q: string, extra = {}) => searchExercises({ ...EMPTY_FILTERS, ...extra, q }).map((r) => r.exercise.id);

describe('search finds what people type', () => {
  it.each([
    ['bench', 'barbell-bench-press'],
    ['benchpress', 'barbell-bench-press'],
    ['bench pres', 'barbell-bench-press'],
    ['skullcrusher', 'lying-triceps-extension'],
    ['rdl', 'romanian-deadlift'],
    ['romanian deadlfit', 'romanian-deadlift'],
    ['db row', 'one-arm-dumbbell-row'],
    ['bb row', 'barbell-bent-over-row'],
    ['chin up', 'pull-up'],
    ['back squat', 'barbell-back-squat'],
    ['ohp', 'barbell-overhead-press'],
    ['lats', 'lat-pulldown'],
  ])('%s → %s first', (q, id) => expect(ids(q)[0]).toBe(id));

  it('does not match letters across words ("rdl" is not in "forward lunge")', () => expect(ids('rdl')).not.toContain('walking-lunge'));
  it('understands body parts', () => {
    expect(ids('abs').slice(0, 16)).toEqual(expect.arrayContaining(['crunch', 'cable-crunch']));
    expect(searchExercises({ ...EMPTY_FILTERS, q: 'leg day' })[0].exercise.region).toBe('legs');
    expect(searchExercises({ ...EMPTY_FILTERS, q: 'chest' })[0].exercise.region).toBe('chest');
    expect(searchExercises({ ...EMPTY_FILTERS, q: 'back' })[0].exercise.region).toBe('back');
    expect(ids('glutes machine').length).toBeGreaterThan(1);
    expect(ids('lats').indexOf('cable-lateral-raise')).toBe(-1);
    expect(searchMuscles('rotator cuff')).toHaveLength(4);
  });
  it('finds a muscle that only a variation trains', () => {
    const hit = searchExercises({ ...EMPTY_FILTERS, muscle: 'wrist-extensors' }).find((r) => r.exercise.id === 'barbell-wrist-curl');
    expect(hit).toMatchObject({ role: 'primary', via: expect.stringMatching(/palms down/i) });
  });
  it('returns nothing for nonsense', () => expect(ids('zzqqxx')).toEqual([]));
});
