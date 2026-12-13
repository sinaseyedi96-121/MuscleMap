/**
 * Timing of one repetition: which part of the start ↔ end loop is concentric, eccentric or a hold, and how long each
 * part lasts at a chosen tempo. The labels are teaching aids for the movement, not measurements of muscle activity.
 */
import type { MovementPhases } from '../../schema/constants';
import { smoothstep } from './geometry';

/** What the main muscles do during a part of the loop. */
export type PhaseKind = 'concentric' | 'eccentric' | 'pause' | 'setup' | 'hold' | 'trunk';

export const TEMPO_IDS = ['steady', 'slow-lower', 'paused', 'fast-up'] as const;
export type TempoId = (typeof TEMPO_IDS)[number];

/** Seconds for the lift, the lowering, the pause in the stretched position and the pause in the shortened position. */
export interface Tempo {
  lift: number;
  lower: number;
  stretchPause: number;
  topPause: number;
}

export const TEMPOS: Record<TempoId, Tempo> = {
  steady: { lift: 2, lower: 2, stretchPause: 0.5, topPause: 0.5 },
  'slow-lower': { lift: 1, lower: 3, stretchPause: 0.5, topPause: 0.5 },
  paused: { lift: 1.5, lower: 2, stretchPause: 1.5, topPause: 0.3 },
  'fast-up': { lift: 0.8, lower: 2, stretchPause: 0.3, topPause: 0.3 },
};

export interface Segment {
  kind: PhaseKind;
  seconds: number;
  /** Progress from the start pose (0) to the end pose (1) at the beginning and end of this segment. */
  from: 0 | 1;
  to: 0 | 1;
}

export interface LoopPlan {
  segments: Segment[];
  /** Length of one repetition in seconds at normal speed. */
  total: number;
  /** Whether a tempo choice changes this loop (not for holds). */
  tempoApplies: boolean;
}

/** The four parts of one loop: start → end, at the end, end → start, at the start. */
export function loopPlan(phases: MovementPhases, tempo: Tempo = TEMPOS.steady): LoopPlan {
  let segs: [PhaseKind, number][];
  switch (phases) {
    case 'lift-first':
      segs = [['concentric', tempo.lift], ['pause', tempo.topPause], ['eccentric', tempo.lower], ['pause', tempo.stretchPause]];
      break;
    case 'lower-first':
      segs = [['eccentric', tempo.lower], ['pause', tempo.stretchPause], ['concentric', tempo.lift], ['pause', tempo.topPause]];
      break;
    case 'hold':
      segs = [['setup', 1.5], ['hold', 4], ['setup', 1.5], ['pause', 0.8]];
      break;
    case 'trunk-hold':
      segs = [['trunk', 2], ['trunk', 1], ['trunk', 2], ['trunk', 0.5]];
      break;
  }
  const ends: [0 | 1, 0 | 1][] = [[0, 1], [1, 1], [1, 0], [0, 0]];
  const segments = segs.map(([kind, seconds], i): Segment => ({ kind, seconds, from: ends[i][0], to: ends[i][1] }));
  return { segments, total: segments.reduce((s, x) => s + x.seconds, 0), tempoApplies: phases === 'lift-first' || phases === 'lower-first' };
}

/** Which segment a point of the loop (phase in [0, 1)) falls in, and the start → end progress there (eased). */
export function planAt(plan: LoopPlan, phase: number): { index: number; segment: Segment; progress: number } {
  let s = (((phase % 1) + 1) % 1) * plan.total;
  for (let i = 0; i < plan.segments.length; i++) {
    const seg = plan.segments[i];
    if (s < seg.seconds || i === plan.segments.length - 1) {
      const local = seg.seconds > 0 ? Math.min(1, s / seg.seconds) : 1;
      return { index: i, segment: seg, progress: seg.from + (seg.to - seg.from) * smoothstep(local) };
    }
    s -= seg.seconds;
  }
  throw new Error('empty loop plan');
}

/** Phase (0..1) where each segment starts, for drawing the timeline. */
export function segmentStarts(plan: LoopPlan): number[] {
  const out: number[] = [];
  let acc = 0;
  for (const seg of plan.segments) {
    out.push(acc / plan.total);
    acc += seg.seconds;
  }
  return out;
}
