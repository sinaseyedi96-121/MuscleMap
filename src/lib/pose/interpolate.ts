import { POSE_JOINTS, type PoseJoint } from '../../schema/constants';
import { angleDelta, dist, lerp, lerpVec, smoothstep } from './geometry';
import { poseBounds, unionBounds, type Bounds, type NormalizedPose } from './normalize';
import { BONES, type Vec } from './skeleton';

const NEIGHBOURS: Record<PoseJoint, PoseJoint[]> = Object.fromEntries(POSE_JOINTS.map((j) => [j, [] as PoseJoint[]])) as Record<
  PoseJoint,
  PoseJoint[]
>;
for (const [a, b] of BONES) {
  NEIGHBOURS[a].push(b);
  NEIGHBOURS[b].push(a);
}

const ROOT_PREFERENCE: PoseJoint[] = ['ankleR', 'ankleL', 'toeR', 'toeL', 'pelvis', 'hipR', 'kneeR', 'wristR', 'wristL', 'neck'];

/** The joint that moves least between the two poses anchors the interpolation (usually the feet). */
export function chooseRoot(a: NormalizedPose, b: NormalizedPose): PoseJoint {
  let best: PoseJoint = 'pelvis';
  let bestD = Infinity;
  for (const j of [...ROOT_PREFERENCE, ...POSE_JOINTS]) {
    const d = dist(a.joints[j], b.joints[j]);
    if (d < bestD - 0.5) {
      best = j;
      bestD = d;
    }
  }
  return best;
}

/** Deep linear interpolation of matching numeric fields; anything that differs in shape is taken from `a`. */
function lerpDeep<T>(a: T, b: T, t: number): T {
  if (typeof a === 'number' && typeof b === 'number') return lerp(a, b, t) as T;
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) return a.map((v, i) => lerpDeep(v, b[i], t)) as T;
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a)) {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(a)) out[k] = lerpDeep((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], t);
    return out as T;
  }
  return a;
}

/**
 * Interpolates two poses by rotating every bone (angle + length) outward from a fixed root,
 * so limbs swing naturally instead of shrinking through the middle of a straight-line blend.
 * Each bone takes the shortest rotation: if a bone turns more than ~150°, add a `mid` keyframe.
 */
export function interpolatePose(a: NormalizedPose, b: NormalizedPose, t: number, root = chooseRoot(a, b)): NormalizedPose {
  const joints = {} as Record<PoseJoint, Vec>;
  joints[root] = lerpVec(a.joints[root], b.joints[root], t);
  const queue: PoseJoint[] = [root];
  const seen = new Set<PoseJoint>([root]);
  while (queue.length) {
    const p = queue.shift()!;
    for (const c of NEIGHBOURS[p]) {
      if (seen.has(c)) continue;
      seen.add(c);
      const va: Vec = [a.joints[c][0] - a.joints[p][0], a.joints[c][1] - a.joints[p][1]];
      const vb: Vec = [b.joints[c][0] - b.joints[p][0], b.joints[c][1] - b.joints[p][1]];
      const angA = Math.atan2(va[1], va[0]);
      const angB = Math.atan2(vb[1], vb[0]);
      const ang = angA + angleDelta(angA, angB) * t;
      const l = lerp(Math.hypot(va[0], va[1]), Math.hypot(vb[0], vb[1]), t);
      joints[c] = [joints[p][0] + l * Math.cos(ang), joints[p][1] + l * Math.sin(ang)];
      queue.push(c);
    }
  }
  const sameProps = a.props.length === b.props.length && a.props.every((p, i) => p.type === b.props[i].type);
  return {
    normalized: true,
    view: a.view,
    facing: a.facing,
    floor: a.floor,
    joints,
    props: sameProps ? a.props.map((p, i) => lerpDeep(p, b.props[i], t)) : a.props,
    marks: t < 0.5 ? a.marks : b.marks,
  };
}

export interface Keyframes {
  start: NormalizedPose;
  end: NormalizedPose;
  mid?: NormalizedPose;
}

/** Fractions of one loop: move to the end, hold, move back, hold. */
const MOVE = 0.4;
const HOLD = 0.1;

/**
 * Pose at a point of the loop (phase in [0, 1)). One loop: start → end (eased), hold, end → start, hold.
 * With a mid keyframe the path goes start → mid → end and back the same way.
 */
export function poseAtPhase(k: Keyframes, phase: number): NormalizedPose {
  const p = ((phase % 1) + 1) % 1;
  let t: number;
  if (p < MOVE) t = p / MOVE;
  else if (p < MOVE + HOLD) t = 1;
  else if (p < 2 * MOVE + HOLD) t = 1 - (p - MOVE - HOLD) / MOVE;
  else t = 0;
  return poseAtProgress(k, smoothstep(t));
}

/** Pose at progress t in [0, 1] from start (0) to end (1). */
export function poseAtProgress(k: Keyframes, t: number): NormalizedPose {
  if (!k.mid) return interpolatePose(k.start, k.end, t);
  return t < 0.5 ? interpolatePose(k.start, k.mid, t * 2) : interpolatePose(k.mid, k.end, (t - 0.5) * 2);
}

/** Bounds that contain every frame of the animation, so the figure never jumps or gets clipped. */
export function animationBounds(k: Keyframes): Bounds {
  const frames: Bounds[] = [];
  for (let i = 0; i <= 20; i++) frames.push(poseBounds(poseAtProgress(k, i / 20)));
  return unionBounds(...frames);
}
