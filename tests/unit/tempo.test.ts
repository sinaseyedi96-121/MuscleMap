import { describe, expect, it } from 'vitest';
import { loopPlan, planAt, segmentStarts, TEMPOS, TEMPO_IDS } from '../../src/lib/pose/tempo';
import { MOVEMENT_PHASES } from '../../src/schema/constants';

describe('repetition timing', () => {
  it('lift-first: start → end is concentric, the way back eccentric', () => {
    const plan = loopPlan('lift-first', TEMPOS['slow-lower']);
    expect(plan.segments.map((s) => s.kind)).toEqual(['concentric', 'pause', 'eccentric', 'pause']);
    expect(plan.segments[0].seconds).toBe(1);
    expect(plan.segments[2].seconds).toBe(3);
    expect(plan.total).toBe(5);
    expect(plan.tempoApplies).toBe(true);
  });

  it('lower-first: start → end is eccentric, then the pause is in the stretch', () => {
    const plan = loopPlan('lower-first', TEMPOS.paused);
    expect(plan.segments.map((s) => s.kind)).toEqual(['eccentric', 'pause', 'concentric', 'pause']);
    expect(plan.segments[1].seconds).toBe(TEMPOS.paused.stretchPause);
  });

  it('holds ignore the tempo', () => {
    for (const p of ['hold', 'trunk-hold'] as const) {
      expect(loopPlan(p, TEMPOS.steady)).toEqual(loopPlan(p, TEMPOS['fast-up']));
      expect(loopPlan(p).tempoApplies).toBe(false);
    }
  });

  it('progress runs start → end → start and stays in [0, 1]', () => {
    for (const phases of MOVEMENT_PHASES)
      for (const id of TEMPO_IDS) {
        const plan = loopPlan(phases, TEMPOS[id]);
        expect(planAt(plan, 0).progress).toBeCloseTo(0);
        const starts = segmentStarts(plan);
        expect(planAt(plan, starts[1]).progress).toBeCloseTo(1);
        expect(planAt(plan, starts[3]).progress).toBeCloseTo(0);
        for (let i = 0; i <= 100; i++) {
          const at = planAt(plan, i / 100);
          expect(at.progress).toBeGreaterThanOrEqual(0);
          expect(at.progress).toBeLessThanOrEqual(1);
        }
      }
  });

  it('wraps phases outside [0, 1)', () => {
    const plan = loopPlan('lift-first');
    expect(planAt(plan, 1.25).index).toBe(planAt(plan, 0.25).index);
    expect(planAt(plan, -0.75).index).toBe(planAt(plan, 0.25).index);
  });
});
