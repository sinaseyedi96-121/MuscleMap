import { z } from 'zod';
import { POSE_JOINTS } from './constants';

/**
 * Pose figure format (data/poses/<folder>/<name>.json), 3D. See CONTRIBUTING.md § Pose figures.
 *
 * Units are centimetres for a 178 cm mannequin. Every point is [x, y, z]:
 *   x = the figure's LEFT (+), so in the front view its right side (R joints) is on YOUR left,
 *   y = up, the floor is y = 0,
 *   z = forward, the way the figure faces when standing in its default orientation.
 * `view` is the author's default camera; the app can turn the figure to any other camera.
 */

const Num = z.number().finite();
export const Point3Schema = z.tuple([Num, Num, Num]);
export const JointSchema = z.enum(POSE_JOINTS);

/**
 * A point: fixed coordinates, a joint, a joint plus an offset, the average of 2 to 4 joints (`mid`, plus offset; e.g. a
 * barbell in both palms: ["wristR", "handR", "wristL", "handL"]), or a
 * point that rides on the bone between two joints (`along`): `t` of the way from the first joint to the second,
 * then `off` cm to the side, in the direction axis × bone (axis default [-1, 0, 0]: the side camera's direction,
 * so in the side view positive `off` is 90° counter-clockwise from the first→second direction).
 * Use `along` for props that must stay on a turning limb, e.g. a leg-curl pad on the back of the lower leg.
 */
export const PointRefSchema = z.union([
  Point3Schema,
  JointSchema,
  z.strictObject({ joint: JointSchema, dx: Num.optional(), dy: Num.optional(), dz: Num.optional() }),
  z.strictObject({ mid: z.array(JointSchema).min(2).max(4).readonly(), dx: Num.optional(), dy: Num.optional(), dz: Num.optional() }),
  z.strictObject({ along: z.tuple([JointSchema, JointSchema]), t: Num, off: Num.optional(), axis: Point3Schema.optional() }),
]);
export type PointRef = z.infer<typeof PointRefSchema>;

/** A direction (need not be unit length). */
const Axis = Point3Schema.optional();
const PlateSize = z.enum(['large', 'medium', 'small', 'none']).optional();

export const PropSchema = z.discriminatedUnion('type', [
  /**
   * Upholstered pad (bench, backrest, seat, preacher pad, leg-press sled, hyperextension pad): a box whose centre
   * line runs from `from` to `to`, `thickness` across (default 9) and `width` wide (default 28) along `widthAxis`
   * (default the x axis, or z when the pad itself runs along x).
   */
  z.strictObject({
    type: z.literal('pad'),
    from: PointRefSchema,
    to: PointRefSchema,
    thickness: Num.positive().optional(),
    width: Num.positive().optional(),
    widthAxis: Axis,
  }),
  /** Metal tube: bench legs, machine frame, rack upright, lever arm, handle. `width` = tube diameter (default 3). */
  z.strictObject({ type: z.literal('frame'), from: PointRefSchema, to: PointRefSchema, width: Num.positive().optional() }),
  /** Box (step, calf block, plyo box, machine base): `at` = centre of its bottom face, `size` = [x, y, z] extents. */
  z.strictObject({ type: z.literal('box'), at: PointRefSchema, size: Point3Schema }),
  /** Weight stack (decor): `at` = centre of its bottom face. */
  z.strictObject({ type: z.literal('stack'), at: PointRefSchema, h: Num.positive().optional() }),
  /** Barbell centred on `at`, along `axis` (default x). `length` default 200. */
  z.strictObject({ type: z.literal('barbell'), at: PointRefSchema, axis: Axis, plates: PlateSize, length: Num.positive().optional() }),
  /** Trap (hex) bar: `at` = midpoint between the two handles, handles along x, frame opening forward. */
  z.strictObject({ type: z.literal('trapbar'), at: PointRefSchema, plates: PlateSize, yaw: Num.optional() }),
  /** Dumbbell centred on `at`, handle along `axis` (default x). */
  z.strictObject({ type: z.literal('dumbbell'), at: PointRefSchema, axis: Axis }),
  /** Kettlebell: `at` = the handle (in the hand); the bell hangs toward `down` (default [0, -1, 0]). */
  z.strictObject({ type: z.literal('kettlebell'), at: PointRefSchema, down: Axis }),
  /** A stack of weight plates on a sleeve (T-bar, plate-loaded machines): disc centre `at`, along `axis` (default x). */
  z.strictObject({ type: z.literal('plates'), at: PointRefSchema, axis: Axis, plates: PlateSize }),
  /** Ab wheel: wheel centre `at`, axle (and handles) along `axis` (default x). */
  z.strictObject({ type: z.literal('wheel'), at: PointRefSchema, axis: Axis }),
  /** Cable from the hand (`from`) to the pulley (`to`). */
  z.strictObject({
    type: z.literal('cable'),
    from: PointRefSchema,
    to: PointRefSchema,
    handle: z.enum(['rope', 'bar', 'single', 'none']).optional(),
  }),
  /** Round roller pad (leg extension, leg curl, hip-abduction pads): radius `r` (default 6), `length` (default 26) along `axis` (default x). */
  z.strictObject({ type: z.literal('roller'), at: PointRefSchema, r: Num.positive().optional(), axis: Axis, length: Num.positive().optional() }),
  /** Fixed bar (pull-up bar, dip bar, hanging bar) centred on `at`, along `axis` (default x), `length` default 120. */
  z.strictObject({ type: z.literal('bar'), at: PointRefSchema, axis: Axis, length: Num.positive().optional() }),
]);
export type Prop = z.infer<typeof PropSchema>;

/** Marks are drawn only in the pose's default camera: an angle or a line is only true in the view it was drawn for. */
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

export const POSE_VIEWS = ['front', 'side', 'back', 'top', 'three-quarter'] as const;
export type PoseView = (typeof POSE_VIEWS)[number];

const REQUIRED_JOINTS = POSE_JOINTS.filter((j) => j !== 'handR' && j !== 'handL');

export const PoseSchema = z
  .strictObject({
    /** The author's default camera. side = seen from the figure's right; top = from above; three-quarter = front-right, a little from above. */
    view: z.enum(POSE_VIEWS),
    /** Optional fine-tuning of the default camera in degrees (yaw 0 = front, 90 = figure's right; pitch 90 = from above). */
    camera: z.strictObject({ yaw: Num, pitch: Num.min(-30).max(90) }).optional(),
    /** Draw the floor at y = 0 (default true). Set false for hanging figures or when the floor would only get in the way. */
    floor: z.boolean().optional(),
    /** Free-text authoring note (not shown in the app). "auto-converted" marks figures lifted from the old 2D format. */
    note: z.string().optional(),
    joints: z.partialRecord(JointSchema, Point3Schema),
    /**
     * Which way each palm faces (world direction, any length; only its part across the hand counts). With it the hand
     * is drawn as a flat hand with a thumb and a warm-coloured palm, so the grip reads from any side. Without it the
     * hand is a plain stub. Give it for every figure in which the hands hold, push or show something.
     */
    palms: z.strictObject({ R: Point3Schema.optional(), L: Point3Schema.optional() }).optional(),
    props: z.array(PropSchema).optional(),
    marks: z.array(MarkSchema).optional(),
  })
  .superRefine((pose, ctx) => {
    for (const j of REQUIRED_JOINTS) {
      if (!(j in pose.joints)) ctx.addIssue({ code: 'custom', path: ['joints', j], message: `missing joint "${j}"` });
    }
  });
export type Pose = z.infer<typeof PoseSchema>;
