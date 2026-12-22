import { describe, expect, it } from 'vitest';
import { painsWithSwapFor } from '../../src/data/pains';
import { searchPains } from '../../src/data/search';

const ids = (q: string) => searchPains(q).map((p) => p.id);

describe('pain guides', () => {
  it('are found by everyday words', () => {
    expect(ids('knee pain')).toEqual(['front-knee', 'kneecap-tendon']);
    expect(ids('my shoulder hurts')).toEqual(['neck', 'shoulder']);
    expect(ids('back pain')).toEqual(['lower-back']);
    expect(ids('tennis elbow')).toEqual(['outer-elbow']);
    expect(ids('shin splints')).toEqual(['shin']);
    expect(ids('plantar fasciitis')).toEqual(['heel']);
  });
  it('stay out of plain exercise searches', () => {
    for (const q of ['knee', 'back', 'squat', 'shoulder press', 'hip thrust', 'heel', '']) expect(ids(q), q).toEqual([]);
  });
  it('are linked from the exercises they offer a swap for', () => {
    expect(painsWithSwapFor('barbell-bench-press').map((p) => p.id)).toEqual(['shoulder']);
    expect(painsWithSwapFor('plank')).toEqual([]);
  });
});
