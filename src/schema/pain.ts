import { z } from 'zod';
import { EVIDENCE_LEVELS } from './constants';
import { SourceSchema } from './exercise';
import { SlugSchema } from './muscle';

const Lines = z.array(z.string().min(10)).min(2).max(6);

/** A common pain by body area: education, not a diagnosis. Say what studies found and never promise a cure. */
export const PainSchema = z.strictObject({
  /** Canonical id, used in the address (#/pain/<id>). Never rename one. */
  id: SlugSchema,
  name: z.string().min(3),
  /** Other words people search for. */
  aliases: z.array(z.string().min(2)).min(1),
  /** Where it hurts and when, in one or two sentences. */
  feels: z.string().min(20),
  /** Signs that need a professional before any training. */
  checkFirst: Lines,
  causes: Lines,
  prevent: Lines,
  /** What to change while it hurts. */
  now: Lines,
  /** How to train while it settles. */
  plan: z.string().min(20),
  /** From the easiest place to start to the hardest. */
  exercises: z.array(z.strictObject({ id: SlugSchema, note: z.string().min(3) })).min(2).max(6),
  swaps: z.array(z.strictObject({ from: SlugSchema, to: SlugSchema, why: z.string().min(10) })).max(5),
  tendons: z.array(SlugSchema).optional(),
  evidence: z.enum(EVIDENCE_LEVELS),
  evidenceNote: z.string().min(20),
  sources: z.array(SourceSchema).min(1),
});
export type Pain = z.infer<typeof PainSchema>;

export const PainsFileSchema = z.array(PainSchema).superRefine((list, ctx) => {
  const ids = list.map((p) => p.id);
  ids.forEach((id, i) => {
    if (ids.indexOf(id) !== i) ctx.addIssue({ code: 'custom', path: [i, 'id'], message: `duplicate pain id "${id}"` });
  });
});
