import { z } from 'zod';
import {
  DETAIL_REGIONS,
  EQUIPMENT,
  EVIDENCE_LEVELS,
  EXERCISE_REGIONS,
  JOINTS_AT_RISK,
  MOVEMENT_PHASES,
  PHOTO_LICENSES,
  PHOTO_SRC_PATTERN,
  POSE_JOINTS,
  POSE_REF_PATTERN,
} from './constants';
import { SlugSchema } from './muscle';
import { POSE_VIEWS } from './pose';

const MuscleIdList = z.array(SlugSchema);
const Text = z.string().trim().min(1);
const PoseRef = z.string().regex(POSE_REF_PATTERN, 'must look like "<folder>/<name>", e.g. "barbell-curl/start"');

export const SourceSchema = z.strictObject({
  /** Full citation that was actually checked: authors, year, title, journal. */
  citation: z.string().min(20),
  url: z.url().optional(),
});
export type Source = z.infer<typeof SourceSchema>;

export const VariationSchema = z.strictObject({
  id: SlugSchema,
  /** Short label shown under the figure, e.g. "Close grip". */
  label: Text,
  /** Optional row heading when an exercise has several kinds of variation, e.g. "Stance width". */
  group: Text.optional(),
  /** Muscles emphasized by this variation (recolored in its side-by-side figure). */
  emphasis: z.strictObject({
    primary: MuscleIdList.min(1),
    secondary: MuscleIdList,
  }),
  /**
   * Muscles this setup asks a bit more (or less) of than the exercise's standard setup. This is a shift in emphasis,
   * not a role: a prime mover stays in `emphasis.primary` even when it works a little less. How sure we are is `evidence`.
   */
  shift: z.strictObject({ more: MuscleIdList, less: MuscleIdList }).optional(),
  /** One line, plain language: what changes and why. */
  explanation: z.string().min(10),
  evidence: z.enum(EVIDENCE_LEVELS),
  /** Why this evidence level, e.g. "EMG studies only; no long-term growth data." Shown in Advanced mode. */
  evidenceNote: z.string().min(10),
  /** Only sources that were actually verified. Leave out otherwise. */
  sources: z.array(SourceSchema).min(1).optional(),
  /** Still pose figure of the grip, stance or setup (also the still frame of the animation with reduced motion). */
  pose: PoseRef.optional(),
  /**
   * Looping movement of this variation, like the exercise's own animation. Convention: "<exercise-id>/var-<id>-start"
   * and "<exercise-id>/var-<id>" (the still figure doubles as the end). A variation that is the exercise as shown
   * points at the exercise's own start / end; one that is another exercise points at that exercise's figures.
   */
  animation: z.strictObject({ start: PoseRef, end: PoseRef, mid: PoseRef.optional() }).optional(),
  /**
   * The card's default camera, when it should differ from its figure's own: e.g. a card that reuses the exercise's
   * side-view animation but has to show the grip. `view` is a preset; `camera` fine-tunes it (as in pose files).
   */
  view: z.enum(POSE_VIEWS).optional(),
  camera: z.strictObject({ yaw: z.number().finite(), pitch: z.number().finite().min(-30).max(90) }).optional(),
});
export type Variation = z.infer<typeof VariationSchema>;

export const MistakeSchema = z.strictObject({
  id: SlugSchema,
  /** Short name of the mistake, e.g. "Rounding the lower back". */
  title: Text,
  joint: z.enum(JOINTS_AT_RISK),
  /** Why it is risky: mechanism in plain words, no fear language, no medical claims. */
  whyRisky: z.string().min(10),
  /** How to fix it: an actionable cue. */
  fix: z.string().min(10),
  /** Pose files (data/poses/<ref>.json). Convention: "<exercise-id>/<mistake-id>-wrong" / "-right". */
  figureWrong: PoseRef,
  figureRight: PoseRef,
  /** Skeleton points to circle in both figures. Defaults from `joint` (see src/lib/pose/skeleton.ts). */
  focus: z.array(z.enum(POSE_JOINTS)).min(1).optional(),
});
export type Mistake = z.infer<typeof MistakeSchema>;

export const PhotoSchema = z.strictObject({
  /** Path relative to data/photos, e.g. "barbell-curl/start.webp". */
  src: z.string().regex(PHOTO_SRC_PATTERN, 'must be "<exercise-id>/<file>.webp"'),
  alt: z.string().min(5),
  /** The title the photo has on its source page (licenses such as CC BY ask for it in the credit). */
  title: Text.optional(),
  /** Which moment of the movement the photo shows. */
  phase: z.enum(['start', 'end', 'other']),
  /** Author / creator exactly as the license requires it to be credited. */
  credit: Text,
  /** A link the author asks to be credited with (e.g. their website); the credit text then links to it. */
  creditUrl: z.url().optional(),
  license: z.enum(PHOTO_LICENSES),
  licenseUrl: z.url(),
  /** Page where the original file and its license can be checked (not a hotlink target). */
  sourceUrl: z.url(),
  /** What was changed, e.g. "Cropped, resized and converted to WebP". */
  changes: Text.optional(),
});
export type Photo = z.infer<typeof PhotoSchema>;

export const ExerciseSchema = z
  .strictObject({
    id: SlugSchema,
    name: Text,
    /** Other names people search for, e.g. "skull crusher". */
    aliases: z.array(Text),
    /**
     * Movement family shared by exercises that do the same movement with other equipment or another setup,
     * e.g. "lateral-raise" for the dumbbell, cable and machine lateral raise. The page links its siblings.
     */
    family: SlugSchema.optional(),
    equipment: z.array(z.enum(EQUIPMENT)).min(1),
    region: z.enum(EXERCISE_REGIONS),
    difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    /** 1 to 2 sentences. */
    summary: z.string().min(20).max(320),
    steps: z.strictObject({
      /** Plain-language steps, always shown. */
      beginner: z.array(Text).min(3).max(10),
      /** Extra biomechanics points shown after the steps in Advanced mode (not a rewrite of the steps). */
      advanced: z.array(Text).min(2).max(8),
    }),
    muscles: z.strictObject({
      primary: MuscleIdList.min(1),
      secondary: MuscleIdList,
      stabilizers: MuscleIdList,
    }),
    variations: z.array(VariationSchema),
    /** Required when there are fewer than 2 variations: says honestly why. */
    variationNote: z.string().min(10).optional(),
    mistakes: z.array(MistakeSchema).min(2).max(4),
    cues: z.strictObject({
      back: z.array(Text),
      shoulders: z.array(Text),
      knees: z.array(Text),
      other: z.array(Text),
    }),
    media: z.strictObject({
      photos: z.array(PhotoSchema),
      /**
       * Looping animation between pose files. Convention: "<exercise-id>/start" and "<exercise-id>/end".
       * Add a `mid` keyframe when a bone turns more than ~150° (interpolation takes the shortest turn).
       * `phases` says whether start → end lifts (concentric), lowers (eccentric) or gets into a hold (isometric).
       */
      animation: z.strictObject({ start: PoseRef, end: PoseRef, mid: PoseRef.optional(), phases: z.enum(MOVEMENT_PHASES) }).optional(),
      /**
       * Cover image on the exercise card and page header, rendered from a pose. Default: the animation's end keyframe
       * in the three-quarter view. Override either part, e.g. { "pose": "plank/start", "view": "side" }.
       */
      cover: z.strictObject({ pose: PoseRef.optional(), view: z.enum(POSE_VIEWS).optional() }).optional(),
      /** Open the animation, variation and mistake figures zoomed in on the hands (the Hands button on): for exercises whose point is the grip or the wrist, such as wrist curls. */
      handsFirst: z.boolean().optional(),
    }),
    /** Which detailed illustration opens as Image 2. */
    detailRegion: z.enum(DETAIL_REGIONS),
  })
  .superRefine((ex, ctx) => {
    const roles = [...ex.muscles.primary, ...ex.muscles.secondary, ...ex.muscles.stabilizers];
    const dup = roles.filter((id, i) => roles.indexOf(id) !== i);
    for (const id of new Set(dup)) {
      ctx.addIssue({ code: 'custom', path: ['muscles'], message: `muscle "${id}" is listed in more than one role` });
    }
    if (ex.variations.length < 2 && !ex.variationNote) {
      ctx.addIssue({
        code: 'custom',
        path: ['variationNote'],
        message: 'fewer than 2 variations: add variationNote explaining why (e.g. "No meaningful variation...")',
      });
    }
    ex.variations.forEach((v, i) => {
      const both = v.emphasis.primary.filter((id) => v.emphasis.secondary.includes(id));
      if (both.length) {
        ctx.addIssue({ code: 'custom', path: ['variations', i, 'emphasis'], message: `in both primary and secondary: ${both.join(', ')}` });
      }
      if (v.shift) {
        const { more, less } = v.shift;
        const clash = more.filter((id) => less.includes(id));
        if (clash.length) ctx.addIssue({ code: 'custom', path: ['variations', i, 'shift'], message: `in both more and less: ${clash.join(', ')}` });
        if (!more.length && !less.length) ctx.addIssue({ code: 'custom', path: ['variations', i, 'shift'], message: 'empty shift: leave the field out' });
        const known = new Set([...roles, ...v.emphasis.primary, ...v.emphasis.secondary]);
        const stray = [...more, ...less].filter((id) => !known.has(id));
        if (stray.length) ctx.addIssue({ code: 'custom', path: ['variations', i, 'shift'], message: `no role in this exercise or variation: ${stray.join(', ')}` });
      }
    });
    const uniq = (ids: string[], path: string) => {
      const seen = new Set<string>();
      ids.forEach((id, i) => {
        if (seen.has(id)) ctx.addIssue({ code: 'custom', path: [path, i, 'id'], message: `duplicate id "${id}"` });
        seen.add(id);
      });
    };
    uniq(ex.variations.map((v) => v.id), 'variations');
    uniq(ex.mistakes.map((m) => m.id), 'mistakes');
    const cueCount = ex.cues.back.length + ex.cues.shoulders.length + ex.cues.knees.length + ex.cues.other.length;
    if (cueCount < 2) ctx.addIssue({ code: 'custom', path: ['cues'], message: 'give at least 2 form cues' });
    if (ex.media.photos.length === 0 && !ex.media.animation) {
      ctx.addIssue({ code: 'custom', path: ['media'], message: 'needs photos or an animation (or both)' });
    }
  });
export type Exercise = z.infer<typeof ExerciseSchema>;
