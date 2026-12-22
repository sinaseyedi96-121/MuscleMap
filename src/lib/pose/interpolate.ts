import { POSE_JOINTS, type PoseJoint } from '../../schema/constants';
import { lerp, smoothstep } from './geometry';
import type { NormalizedPose, Palms } from './normalize';
import { BONES } from './skeleton';
import { dist3, len3, lerp3, madd3, mul3, slerp3, sub3, type V3 } from './vec3';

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
    const d = dist3(a.joints[j], b.joints[j]);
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
 * Interpolates two poses in 3D by turning every bone (direction slerp, length lerp) outward from a fixed root,
 * so limbs swing naturally and keep their length instead of shrinking through the middle of a straight blend.
 * Each bone takes the shortest turn: if a bone turns more than ~150°, add a `mid` keyframe.
 */
export function interpolatePose(a: NormalizedPose, b: NormalizedPose, t: number, root = chooseRoot(a, b)): NormalizedPose {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const joints = {} as Record<PoseJoint, V3>;
  joints[root] = lerp3(a.joints[root], b.joints[root], t);
  const queue: PoseJoint[] = [root];
  const seen = new Set<PoseJoint>([root]);
  while (queue.length) {
    const p = queue.shift()!;
    for (const c of NEIGHBOURS[p]) {
      if (seen.has(c)) continue;
      seen.add(c);
      const va = sub3(a.joints[c], a.joints[p]);
      const vb = sub3(b.joints[c], b.joints[p]);
      const la = len3(va);
      const lb = len3(vb);
      const l = lerp(la, lb, t);
      const dir = la < 1e-6 || lb < 1e-6 ? lerp3(va, vb, t) : slerp3(mul3(va, 1 / la), mul3(vb, 1 / lb), t);
      joints[c] = la < 1e-6 || lb < 1e-6 ? madd3(joints[p], dir, 1) : madd3(joints[p], dir, l);
      queue.push(c);
    }
  }
  const palms: Palms = {};
  for (const side of ['R', 'L'] as const) {
    const pa = a.palms[side];
    const pb = b.palms[side];
    if (pa && pb) palms[side] = slerp3(pa, pb, t, sub3(b.joints[`hand${side}`], b.joints[`wrist${side}`]));
    else if (pa ?? pb) palms[side] = pa ?? pb;
  }
  const sameProps = a.props.length === b.props.length && a.props.every((p, i) => p.type === b.props[i].type);
  return {
    normalized: true,
    view: a.view,
    camera: a.camera,
    floor: a.floor,
    joints,
    palms,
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

/** Half-width of the stretch around the mid keyframe where its corner is rounded off. */
const ROUND = 0.12;

/**
 * Pose at progress t in [0, 1] from start (0) to end (1). With a mid keyframe, the two halves would meet in a sharp
 * corner (every joint changing speed and direction at once), so the stretch around it follows a curve instead.
 */
export function poseAtProgress(k: Keyframes, t: number): NormalizedPose {
  if (!k.mid) return interpolatePose(k.start, k.end, t);
  const { start, mid, end } = k;
  const before = (u: number) => interpolatePose(start, mid, u * 2);
  const after = (u: number) => interpolatePose(mid, end, (u - 0.5) * 2);
  if (t <= 0.5 - ROUND) return before(t);
  if (t >= 0.5 + ROUND) return after(t);
  const u = (t - 0.5 + ROUND) / (2 * ROUND);
  return interpolatePose(before(0.5 - ROUND + u * ROUND), after(0.5 + u * ROUND), u);
}

/** Frames sampled along the animation, for framing (bounds) that never clips any frame. */
export function sampleFrames(k: Keyframes, n = 8): NormalizedPose[] {
  const out: NormalizedPose[] = [];
  for (let i = 0; i <= n; i++) out.push(poseAtProgress(k, i / n));
  return out;
}
