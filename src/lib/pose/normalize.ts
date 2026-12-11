import { POSE_JOINTS, type PoseJoint } from '../../schema/constants';
import type { Mark, PointRef, Pose, Prop } from '../../schema/pose';
import { add, mid, norm, scale, sub } from './geometry';
import type { Vec } from './skeleton';

/** Offset applied to the far (left) limbs when a side-view pose omits them. */
export const FAR_SIDE_OFFSET: Vec = [-2.5, 0];

export interface NormalizedPose {
  readonly normalized: true;
  view: 'side' | 'front';
  facing: 'right' | 'left';
  floor: boolean;
  joints: Record<PoseJoint, Vec>;
  props: Prop[];
  marks: Mark[];
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function isNormalized(p: Pose | NormalizedPose): p is NormalizedPose {
  return (p as NormalizedPose).normalized === true;
}

/** Fill defaults and the far-side joints so every pose has all 19 points. */
export function normalizePose(pose: Pose | NormalizedPose): NormalizedPose {
  if (isNormalized(pose)) return pose;
  const joints = {} as Record<PoseJoint, Vec>;
  for (const j of POSE_JOINTS) {
    if (j === 'handR' || j === 'handL') continue;
    const given = pose.joints[j];
    if (given) {
      joints[j] = [given[0], given[1]];
    } else if (j.endsWith('L')) {
      const right = pose.joints[j.replace(/L$/, 'R') as PoseJoint];
      if (!right) throw new Error(`pose is missing "${j}" and its right-side twin`);
      joints[j] = add(right, FAR_SIDE_OFFSET);
    } else {
      throw new Error(`pose is missing joint "${j}"`);
    }
  }
  // Hands are optional: copy the near hand for an omitted far arm, otherwise continue the forearm line.
  for (const side of ['R', 'L'] as const) {
    const hand = `hand${side}` as const;
    const wrist = joints[`wrist${side}`];
    const given = pose.joints[hand];
    if (given) joints[hand] = [given[0], given[1]];
    else if (side === 'L' && !pose.joints.wristL && pose.joints.handR) joints.handL = add(pose.joints.handR, FAR_SIDE_OFFSET);
    else joints[hand] = add(wrist, scale(norm(sub(wrist, joints[`elbow${side}`])), 7.5));
  }
  return {
    normalized: true,
    view: pose.view,
    facing: pose.facing ?? 'right',
    floor: pose.floor ?? true,
    joints,
    props: pose.props ?? [],
    marks: pose.marks ?? [],
  };
}

export function resolvePoint(ref: PointRef, joints: Record<PoseJoint, Vec>): Vec {
  if (Array.isArray(ref)) return [ref[0], ref[1]];
  if (typeof ref === 'string') return joints[ref];
  if ('joint' in ref) return add(joints[ref.joint], [ref.dx ?? 0, ref.dy ?? 0]);
  if ('along' in ref) {
    const a = joints[ref.along[0]];
    const d = sub(joints[ref.along[1]], a);
    const n = norm(d);
    return add(add(a, scale(d, ref.t)), scale([-n[1], n[0]], ref.off ?? 0));
  }
  return add(mid(joints[ref.mid[0]], joints[ref.mid[1]]), [ref.dx ?? 0, ref.dy ?? 0]);
}

const PLATE_RADIUS = { large: 22.5, medium: 17, small: 11, none: 2.5 } as const;
export const plateRadius = (plates: keyof typeof PLATE_RADIUS = 'large') => PLATE_RADIUS[plates];

/** Bounding box in pose coordinates (y up), including body thickness, props and marks. */
export function poseBounds(pose: NormalizedPose): Bounds {
  const b: Bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const grow = (p: Vec, r = 0) => {
    b.minX = Math.min(b.minX, p[0] - r);
    b.maxX = Math.max(b.maxX, p[0] + r);
    b.minY = Math.min(b.minY, p[1] - r);
    b.maxY = Math.max(b.maxY, p[1] + r);
  };
  const J = pose.joints;
  for (const j of POSE_JOINTS) grow(J[j], j === 'head' ? 13 : 9);
  const P = (r: PointRef) => resolvePoint(r, J);
  for (const prop of pose.props) {
    switch (prop.type) {
      case 'pad':
        grow(P(prop.from), (prop.thickness ?? 9) / 2 + 1);
        grow(P(prop.to), (prop.thickness ?? 9) / 2 + 1);
        break;
      case 'frame':
        grow(P(prop.from), 2);
        grow(P(prop.to), 2);
        break;
      case 'box':
      case 'stack': {
        const at = P(prop.at);
        const w = prop.type === 'box' ? prop.w : 16;
        const h = prop.type === 'box' ? prop.h : (prop.h ?? 40);
        grow(at, 1);
        grow([at[0] + w, at[1] + h], 1);
        break;
      }
      case 'barbell': {
        const at = P(prop.at);
        const r = plateRadius(prop.plates);
        if (pose.view === 'side') grow(at, r + 1);
        else {
          const half = (prop.length ?? 200) / 2;
          grow([at[0] - half, at[1]], r + 1);
          grow([at[0] + half, at[1]], r + 1);
        }
        break;
      }
      case 'dumbbell':
        grow(P(prop.at), 12);
        break;
      case 'cable':
        grow(P(prop.from), 3);
        grow(P(prop.to), 5);
        break;
      case 'roller':
        grow(P(prop.at), (prop.r ?? 6) + 1);
        break;
      case 'bar':
        grow(P(prop.at), 4);
        break;
    }
  }
  for (const mark of pose.marks) {
    if (mark.type === 'label') grow(P(mark.at), 14);
    else if (mark.type === 'angle') grow(P(mark.at), 22);
    else {
      grow(P(mark.from), 4);
      grow(P(mark.to), 4);
    }
  }
  if (pose.floor) {
    b.minY = Math.min(b.minY, -2);
  }
  if (pose.facing === 'left') {
    const { minX, maxX } = b;
    b.minX = -maxX;
    b.maxX = -minX;
  }
  return b;
}

export function unionBounds(...all: Bounds[]): Bounds {
  return all.reduce(
    (acc, b) => ({
      minX: Math.min(acc.minX, b.minX),
      minY: Math.min(acc.minY, b.minY),
      maxX: Math.max(acc.maxX, b.maxX),
      maxY: Math.max(acc.maxY, b.maxY),
    }),
    { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity },
  );
}
