import type { PoseJoint } from '../../schema/constants';
import type { Pose } from '../../schema/pose';
import { normalizePose, plateRadius, resolvePoint, type NormalizedPose } from './normalize';
import { BONES, BONE_TOLERANCE, boneKey, boneLength } from './skeleton';
import { cross3, dist3, dot3, len3, norm3, reject3, rotate3, sub3, type V3 } from './vec3';

/** How far (degrees) an elbow or knee may bend the wrong way before the validator complains. */
export const HYPEREXTENSION_LIMIT = 5;
/** "-wrong" mistake figures may show a locked-out joint (that is often the mistake), up to this. */
export const HYPEREXTENSION_LIMIT_WRONG = 15;

const angle = (a: V3, b: V3) => (Math.acos(Math.max(-1, Math.min(1, dot3(norm3(a), norm3(b))))) * 180) / Math.PI;

/**
 * Wrong-way bend (degrees) of an elbow: the forearm should swing toward the front of the upper arm (the front of
 * the chest carried along with the arm), allowing for about ±135° of upper-arm rotation. 0 when plausible.
 */
export function elbowWrongBend(j: Record<PoseJoint, V3>, side: 'R' | 'L', limit = HYPEREXTENSION_LIMIT): number {
  const up = norm3(sub3(j.neck, j.thorax));
  const left = norm3(reject3(sub3(j.shoulderL, j.shoulderR), up));
  const fwd = cross3(left, up);
  const d = norm3(sub3(j[`elbow${side}`], j[`shoulder${side}`]));
  const fore = sub3(j[`wrist${side}`], j[`elbow${side}`]);
  const bend = angle(d, fore);
  if (bend <= limit) return 0;
  const down: V3 = [-up[0], -up[1], -up[2]];
  const swing = angle(down, d);
  if (swing > 150) return 0; // arm straight overhead: the front of the arm is ambiguous
  const axis = cross3(down, d);
  const ant = len3(axis) < 1e-6 ? fwd : rotate3(fwd, norm3(axis), (swing * Math.PI) / 180);
  const b = reject3(fore, d);
  return angle(b, ant) > 135 ? bend : 0;
}

/** Wrong-way bend (degrees) of a knee: the knee must sit on the toes' side of the hip–ankle line. */
export function kneeWrongBend(j: Record<PoseJoint, V3>, side: 'R' | 'L', limit = HYPEREXTENSION_LIMIT): number {
  const hip = j[`hip${side}`];
  const knee = j[`knee${side}`];
  const ankle = j[`ankle${side}`];
  const thigh = sub3(knee, hip);
  const shank = sub3(ankle, knee);
  const bend = angle(thigh, shank);
  if (bend <= limit) return 0;
  const f = reject3(sub3(j[`toe${side}`], ankle), norm3(shank));
  // Direction the knee is pushed out of the hip–ankle line.
  const line = norm3(sub3(ankle, hip));
  const k = reject3(sub3(knee, hip), line);
  if (len3(f) < 1e-6 || len3(k) < 1e-6) return 0;
  return angle(k, f) > 110 ? bend : 0;
}

/**
 * Checks of a 3D pose that the schema cannot express: every bone within ±1.5 cm of its length, no elbow or knee
 * bent the wrong way past 5° (15° in a "-wrong" mistake figure), nothing below the floor when the floor is drawn. Returns readable problems.
 */
export function checkPose(input: Pose | NormalizedPose, opts: { wrongFigure?: boolean } = {}): string[] {
  const pose = normalizePose(input);
  const j = pose.joints;
  const out: string[] = [];
  for (const [a, b] of BONES) {
    const l = dist3(j[a], j[b]);
    const want = boneLength(a, b);
    if (Math.abs(l - want) > BONE_TOLERANCE) out.push(`bone ${a}-${b} is ${l.toFixed(1)} cm; the mannequin's ${boneKey(a, b)} is ${want} cm (±${BONE_TOLERANCE})`);
  }
  for (const s of ['R', 'L'] as const) {
    const limit = opts.wrongFigure ? HYPEREXTENSION_LIMIT_WRONG : HYPEREXTENSION_LIMIT;
    const e = elbowWrongBend(j, s, limit);
    if (e) out.push(`elbow${s} bends the wrong way (${e.toFixed(0)}°)`);
    const k = kneeWrongBend(j, s, limit);
    if (k) out.push(`knee${s} bends the wrong way (${k.toFixed(0)}°)`);
  }
  for (const s of ['R', 'L'] as const) {
    const palm = pose.palms[s];
    if (palm && len3(reject3(palm, norm3(sub3(j[`hand${s}`], j[`wrist${s}`])))) < 0.3) out.push(`palms.${s} points almost along the hand: give the direction the palm faces, across the hand`);
  }
  if (pose.floor) {
    for (const [name, p] of Object.entries(j)) if (p[1] < -0.5) out.push(`${name} is below the floor (y = ${p[1].toFixed(1)})`);
    for (const prop of pose.props) {
      if (prop.type === 'barbell' || prop.type === 'plates' || prop.type === 'trapbar') {
        const c = resolvePoint(prop.at, j);
        const r = plateRadius(prop.plates);
        if (c[1] - r < -1) out.push(`${prop.type} plates go below the floor (lowest point y = ${(c[1] - r).toFixed(1)})`);
      }
    }
  }
  return out;
}
