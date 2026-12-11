import { z } from 'zod';
import { POSE_JOINTS } from '../../../src/schema/constants';

/**
 * LEGACY (v1): the old 2D pose format, kept only so the old 2D generators in ./poses/ (reference material for
 * the 3D rewrite) still typecheck and so scripts/media/convert2d.ts can read v1 files. The app uses src/schema/pose.ts.
 *
 * Pose figure format (data/poses/<folder>/<name>.json). See CONTRIBUTING.md § Pose figures.
 * Units are centimetres for a 178 cm mannequin. x points right, y points UP, the floor is y = 0.
 * Side view: the figure faces right (+x), so its RIGHT side (R joints) is nearest to you.
 * Front view: anterior view, the figure faces you, so its right side (R joints) is on YOUR left.
 */

const Num = z.number().finite();
export const PointSchema = z.tuple([Num, Num]);
export const JointSchema = z.enum(POSE_JOINTS);

/**
 * A point: fixed coordinates, a joint, a joint plus an offset, the midpoint of two joints (plus offset), or a
 * point that rides on the bone between two joints (`along`): `t` of the way from the first joint to the second,
 * then `off` cm to the side (positive = 90° counter-clockwise from the first→second direction, y up). Use
 * `along` for props that must stay on a turning limb, e.g. a leg-curl pad on the back of the lower leg.
 */
export const PointRefSchema = z.union([
  PointSchema,
  JointSchema,
  z.strictObject({ joint: JointSchema, dx: Num.optional(), dy: Num.optional() }),
  z.strictObject({ mid: z.tuple([JointSchema, JointSchema]), dx: Num.optional(), dy: Num.optional() }),
  z.strictObject({ along: z.tuple([JointSchema, JointSchema]), t: Num, off: Num.optional() }),
]);
export type PointRef = z.infer<typeof PointRefSchema>;

const PropLayer = z.enum(['back', 'front']).optional();

export const PropSchema = z.discriminatedUnion('type', [
  /** Upholstered pad: bench, backrest, seat, preacher pad, leg-press sled, hyperextension pad. */
  z.strictObject({ type: z.literal('pad'), from: PointRefSchema, to: PointRefSchema, thickness: Num.positive().optional(), layer: PropLayer }),
  /** Metal tube: bench legs, machine frame, rack upright, handles. */
  z.strictObject({ type: z.literal('frame'), from: PointRefSchema, to: PointRefSchema, width: Num.positive().optional(), layer: PropLayer }),
  /** Box: step, calf block, plyo box. `at` is the bottom-left corner. */
  z.strictObject({ type: z.literal('box'), at: PointRefSchema, w: Num.positive(), h: Num.positive(), layer: PropLayer }),
  /**
   * Barbell. Side view: drawn end-on (plate circle). Front view: full bar centred on `at`,
   * horizontal unless `angle` (degrees, counter-clockwise) is given, e.g. 90 for a lifter seen from above on a bench.
   */
  z.strictObject({
    type: z.literal('barbell'),
    at: PointRefSchema,
    plates: z.enum(['large', 'medium', 'small', 'none']).optional(),
    length: Num.positive().optional(),
    angle: Num.optional(),
    layer: PropLayer,
  }),
  /** Dumbbell. "end" = seen end-on (circle), "side" = profile rotated by `angle` degrees. */
  z.strictObject({
    type: z.literal('dumbbell'),
    at: PointRefSchema,
    orientation: z.enum(['end', 'side']).optional(),
    angle: Num.optional(),
    layer: PropLayer,
  }),
  /** Cable from the hand (`from`) to the pulley (`to`). */
  z.strictObject({
    type: z.literal('cable'),
    from: PointRefSchema,
    to: PointRefSchema,
    handle: z.enum(['rope', 'bar', 'single', 'none']).optional(),
    layer: PropLayer,
  }),
  /** Round roller pad (leg extension, leg curl, hip-abduction pads seen end-on). */
  z.strictObject({ type: z.literal('roller'), at: PointRefSchema, r: Num.positive().optional(), layer: PropLayer }),
  /** Fixed bar seen end-on (pull-up bar, dip bar, hanging bar) in side view. */
  z.strictObject({ type: z.literal('bar'), at: PointRefSchema, layer: PropLayer }),
  /** Weight stack (decor). `at` is the bottom-left corner. */
  z.strictObject({ type: z.literal('stack'), at: PointRefSchema, h: Num.positive().optional(), layer: PropLayer }),
]);
export type Prop = z.infer<typeof PropSchema>;

export const MarkSchema = z.discriminatedUnion('type', [
  /** Direction / motion cue, e.g. knees caving in. */
  z.strictObject({ type: z.literal('arrow'), from: PointRefSchema, to: PointRefSchema }),
  /** Reference line, e.g. a vertical over mid-foot. */
  z.strictObject({ type: z.literal('line'), from: PointRefSchema, to: PointRefSchema, dashed: z.boolean().optional() }),
  /** Angle arc at a vertex between two points, with an optional short label such as "45°". */
  z.strictObject({ type: z.literal('angle'), at: PointRefSchema, a: PointRefSchema, b: PointRefSchema, label: z.string().max(12).optional() }),
  /** Short text. Use sparingly: explanations belong in the exercise JSON. */
  z.strictObject({ type: z.literal('label'), at: PointRefSchema, text: z.string().min(1).max(40), anchor: z.enum(['start', 'middle', 'end']).optional() }),
]);
export type Mark = z.infer<typeof MarkSchema>;

const CORE_JOINTS = ['head', 'neck', 'thorax', 'lumbar', 'pelvis'] as const;
const RIGHT_JOINTS = ['shoulderR', 'elbowR', 'wristR', 'hipR', 'kneeR', 'ankleR', 'toeR'] as const;
const LEFT_JOINTS = ['shoulderL', 'elbowL', 'wristL', 'hipL', 'kneeL', 'ankleL', 'toeL'] as const;

export const PoseSchema = z
  .strictObject({
    view: z.enum(['side', 'front']),
    /** Side view only. Author every pose facing right; "left" mirrors it when drawn. */
    facing: z.enum(['right', 'left']).optional(),
    /** Draw the floor line at y = 0 (default true). Set false for hanging or lying-from-above views. */
    floor: z.boolean().optional(),
    joints: z.partialRecord(JointSchema, PointSchema),
    props: z.array(PropSchema).optional(),
    marks: z.array(MarkSchema).optional(),
    /** Free-text authoring note (not shown in the app). */
    note: z.string().optional(),
  })
  .superRefine((pose, ctx) => {
    const required: readonly string[] =
      pose.view === 'front' ? [...CORE_JOINTS, ...RIGHT_JOINTS, ...LEFT_JOINTS] : [...CORE_JOINTS, ...RIGHT_JOINTS];
    for (const j of required) {
      if (!(j in pose.joints)) ctx.addIssue({ code: 'custom', path: ['joints', j], message: `missing joint "${j}"` });
    }
    if ('handL' in pose.joints && !('wristL' in pose.joints)) {
      ctx.addIssue({ code: 'custom', path: ['joints', 'handL'], message: 'handL given without the left arm' });
    }
    if (pose.view === 'side') {
      const givenLeft = LEFT_JOINTS.filter((j) => j in pose.joints);
      if (givenLeft.length > 0 && givenLeft.length < LEFT_JOINTS.length) {
        ctx.addIssue({
          code: 'custom',
          path: ['joints'],
          message: `side view: give all left joints or none (none = copied from the right side). Missing: ${LEFT_JOINTS.filter((j) => !(j in pose.joints)).join(', ')}`,
        });
      }
    }
  });
export type Pose = z.infer<typeof PoseSchema>;

/** v1 per-view bone lengths. */
export const BONE_LENGTH_2D: Record<string, { side: number; front: number }> = {
  'neck-head': { side: 18, front: 18 },
  'neck-thorax': { side: 23, front: 23 },
  'thorax-lumbar': { side: 17, front: 17 },
  'lumbar-pelvis': { side: 15, front: 15 },
  'neck-shoulder': { side: 6, front: 19 },
  'shoulder-elbow': { side: 33, front: 33 },
  'elbow-wrist': { side: 26, front: 26 },
  'wrist-hand': { side: 8, front: 8 },
  'pelvis-hip': { side: 3, front: 9 },
  'hip-knee': { side: 44, front: 44 },
  'knee-ankle': { side: 43, front: 43 },
  'ankle-toe': { side: 20, front: 10 },
};
