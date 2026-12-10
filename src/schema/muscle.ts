import { z } from 'zod';
import { LAYERS, MUSCLE_REGIONS, SLUG_PATTERN, VIEWS } from './constants';

export const SlugSchema = z.string().regex(SLUG_PATTERN, 'must be lowercase kebab-case, e.g. "biceps-short-head"');

export const MuscleSchema = z.strictObject({
  /** Canonical ID. Every SVG region and every exercise refers to muscles by this ID. */
  id: SlugSchema,
  /** Gym name, e.g. "Biceps, short head". */
  commonName: z.string().min(1),
  /** English anatomical name (no Latin grammar), e.g. "Biceps brachii, short head". */
  anatomicalName: z.string().min(1),
  /** Family the muscle belongs to, e.g. "Biceps", "Rotator cuff", "Quadriceps". */
  parentGroup: z.string().min(1),
  region: z.enum(MUSCLE_REGIONS),
  layer: z.enum(LAYERS),
  /** Which body-map figure(s) the muscle appears on. */
  view: z.enum(VIEWS),
  /** What it does, in 1 to 2 plain sentences. */
  function: z.string().min(10),
  /** Optional extra detail shown in Advanced mode. */
  advancedNote: z.string().min(10).optional(),
});
export type Muscle = z.infer<typeof MuscleSchema>;

export const MusclesFileSchema = z.array(MuscleSchema).superRefine((muscles, ctx) => {
  const seen = new Set<string>();
  muscles.forEach((m, i) => {
    if (seen.has(m.id)) ctx.addIssue({ code: 'custom', path: [i, 'id'], message: `duplicate muscle id "${m.id}"` });
    seen.add(m.id);
  });
});
