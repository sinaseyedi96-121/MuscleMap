import { z } from 'zod';
import { EVIDENCE_LEVELS, MUSCLE_REGIONS, VIEWS } from './constants';
import { SourceSchema } from './exercise';
import { SlugSchema } from './muscle';

/** How an exercise loads a tendon: heavy and slow, a long hold, or fast and springy. */
export const TENDON_LOADS = ['heavy', 'hold', 'spring'] as const;
export type TendonLoad = (typeof TENDON_LOADS)[number];

/** Tendons are their own category: they never get a muscle role (primary, secondary, stabilizer). */
export const TendonSchema = z.strictObject({
  /** Canonical id, also `data-tendon` in the body maps (scripts/anatomy/tendons.ts). Never rename one. */
  id: SlugSchema,
  name: z.string().min(1),
  anatomicalName: z.string().min(1),
  region: z.enum(MUSCLE_REGIONS),
  view: z.enum(VIEWS),
  /** Muscles that pull on it. */
  muscles: z.array(SlugSchema).min(1),
  /** From where to where, in plain words. */
  connects: z.string().min(10),
  function: z.string().min(10),
  /** How to train it. No force numbers, no promises about injuries. */
  training: z.string().min(10),
  exercises: z.array(z.strictObject({ id: SlugSchema, kind: z.enum(TENDON_LOADS), note: z.string().min(3).optional() })).min(1),
  evidence: z.enum(EVIDENCE_LEVELS),
  evidenceNote: z.string().min(10),
  sources: z.array(SourceSchema).min(1).optional(),
});
export type Tendon = z.infer<typeof TendonSchema>;

export const TendonsFileSchema = z.array(TendonSchema).superRefine((list, ctx) => {
  const ids = list.map((t) => t.id);
  ids.forEach((id, i) => {
    if (ids.indexOf(id) !== i) ctx.addIssue({ code: 'custom', path: [i, 'id'], message: `duplicate tendon id "${id}"` });
  });
});
