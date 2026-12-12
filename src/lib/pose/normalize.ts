import { POSE_JOINTS, type PoseJoint } from '../../schema/constants';
import type { Mark, PointRef, Pose, PoseView, Prop } from '../../schema/pose';
import { VIEW_CAMERAS, type Camera } from './camera';
import { BONE_LENGTH } from './skeleton';
import { add3, cross3, lerp3, madd3, norm3, sub3, type V3 } from './vec3';

export interface NormalizedPose {
  readonly normalized: true;
  /** The author's default view. */
  view: PoseView;
  /** The author's default camera (the preset of `view`, or the pose's `camera`). Marks are drawn only here. */
  camera: Camera;
  floor: boolean;
  joints: Record<PoseJoint, V3>;
  /** Unit palm directions, when the author gave them (see Pose.palms). */
  palms: Palms;
  props: Prop[];
  marks: Mark[];
}

export interface Palms {
  R?: V3;
  L?: V3;
}

export function isNormalized(p: Pose | NormalizedPose): p is NormalizedPose {
  return (p as NormalizedPose).normalized === true;
}

/** Fills defaults and the optional hands, so every pose has all 21 points. */
export function normalizePose(pose: Pose | NormalizedPose): NormalizedPose {
  if (isNormalized(pose)) return pose;
  const joints = {} as Record<PoseJoint, V3>;
  for (const j of POSE_JOINTS) {
    if (j === 'handR' || j === 'handL') continue;
    const given = pose.joints[j];
    if (!given) throw new Error(`pose is missing joint "${j}"`);
    joints[j] = [given[0], given[1], given[2]];
  }
  // Hands are optional: without them the hand continues the forearm line.
  for (const side of ['R', 'L'] as const) {
    const given = pose.joints[`hand${side}`];
    const wrist = joints[`wrist${side}`];
    joints[`hand${side}`] = given
      ? [given[0], given[1], given[2]]
      : madd3(wrist, norm3(sub3(wrist, joints[`elbow${side}`])), BONE_LENGTH['wrist-hand']);
  }
  return {
    normalized: true,
    view: pose.view,
    camera: pose.camera ? { ...pose.camera } : { ...VIEW_CAMERAS[pose.view] },
    floor: pose.floor ?? true,
    joints,
    palms: {
      ...(pose.palms?.R ? { R: norm3(pose.palms.R) } : {}),
      ...(pose.palms?.L ? { L: norm3(pose.palms.L) } : {}),
    },
    props: pose.props ?? [],
    marks: pose.marks ?? [],
  };
}

const DEFAULT_ALONG_AXIS: V3 = [-1, 0, 0];

export function resolvePoint(ref: PointRef, joints: Record<PoseJoint, V3>): V3 {
  if (Array.isArray(ref)) return [ref[0], ref[1], ref[2]];
  if (typeof ref === 'string') return joints[ref];
  if ('joint' in ref) return add3(joints[ref.joint], [ref.dx ?? 0, ref.dy ?? 0, ref.dz ?? 0]);
  if ('along' in ref) {
    const a = joints[ref.along[0]];
    const b = joints[ref.along[1]];
    const p = lerp3(a, b, ref.t);
    if (!ref.off) return p;
    const n = norm3(cross3(ref.axis ?? DEFAULT_ALONG_AXIS, norm3(sub3(b, a))));
    return madd3(p, n, ref.off);
  }
  const m: V3 = [0, 0, 0];
  for (const j of ref.mid) {
    m[0] += joints[j][0] / ref.mid.length;
    m[1] += joints[j][1] / ref.mid.length;
    m[2] += joints[j][2] / ref.mid.length;
  }
  return add3(m, [ref.dx ?? 0, ref.dy ?? 0, ref.dz ?? 0]);
}

const PLATE_RADIUS = { large: 22.5, medium: 17, small: 11, none: 2.5 } as const;
export const plateRadius = (plates: keyof typeof PLATE_RADIUS = 'large') => PLATE_RADIUS[plates];
