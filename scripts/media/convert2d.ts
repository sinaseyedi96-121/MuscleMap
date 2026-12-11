/**
 * Automatic 2D → 3D converter for the v1 pose figures (a stop-gap until the pose agents write fk3d generators).
 *
 *   npx tsx scripts/media/convert2d.ts                       # every exercise folder of the v1 data
 *   npx tsx scripts/media/convert2d.ts push-up plank --dry   # some folders, print a summary, write nothing
 *   npx tsx scripts/media/convert2d.ts --rev=<git-rev>       # read the 2D files from another commit
 *
 * The v1 2D files are read from git (default rev 5dd39b6, the last v1 commit), so this can be re-run at any time.
 * Folders that have a hand-written generator in scripts/media/poses3d/ are skipped (pass --force to convert anyway).
 *
 * How a figure is lifted: the authored view's two coordinates are kept, the missing one is solved bone by bone
 * from the pelvis outward: a bone drawn shorter than its true length leaves the drawing plane by exactly the missing
 * amount (bone lengths become exact); toward or away from the viewer is decided by the other view's figures of the
 * same exercise when there are any (e.g. a front-view squat takes its knee depth from the side-view keyframes),
 * otherwise by canonical body widths. Bones drawn too long are shortened. Front-view figures "seen from above"
 * (lifters lying on a bench or in a push-up) become top-view figures that take their heights and props from the
 * matching side-view figure. Every file is marked "note": "auto-converted | <v1 note>".
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { POSE_JOINTS, type PoseJoint } from '../../src/schema/constants';
import { BONES, boneLength, checkPose, elbowWrongBend, kneeWrongBend, normalizePose, renderPoseSvg } from '../../src/lib/pose';
import { PoseSchema, type Mark, type PointRef, type Pose, type Prop } from '../../src/schema/pose';
import type { Mark as Mark2, PointRef as Ref2, Pose as Pose2, Prop as Prop2 } from './legacy2d/schema2d';
import { formatPose } from './format';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const flag = (n: string) => args.includes(`--${n}`);
const rev = args.find((a) => a.startsWith('--rev='))?.slice(6) ?? '5dd39b6';
const only = args.filter((a) => !a.startsWith('--'));

type V2 = [number, number];
type V3 = [number, number, number];
type Mode = 'side' | 'front' | 'top';
type J2 = Record<PoseJoint, V2>;

const git = (...a: string[]) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

// ------------------------------------------------------------------ reading v1

function load2d(): Map<string, Map<string, Pose2>> {
  const out = new Map<string, Map<string, Pose2>>();
  for (const raw of git('ls-tree', '-r', '--name-only', rev, 'data/poses').split('\n')) {
    const path = raw.trim();
    const m = /^data\/poses\/([^/]+)\/([^/]+)\.json$/.exec(path);
    if (!m) continue;
    const [, folder, name] = m;
    if (only.length && !only.includes(folder)) continue;
    const pose = JSON.parse(git('show', `${rev}:${path}`)) as Pose2;
    if (!out.has(folder)) out.set(folder, new Map());
    out.get(folder)!.set(name, pose);
  }
  return out;
}

/** All 21 joints of a v1 pose (far side copied from the near side when omitted; hands only when given). */
function joints2d(p: Pose2): { j: J2; hands: Set<'R' | 'L'> } {
  const j = {} as J2;
  const hands = new Set<'R' | 'L'>();
  for (const name of POSE_JOINTS) {
    if (name === 'handR' || name === 'handL') continue;
    const given = p.joints[name];
    if (given) j[name] = [given[0], given[1]];
    else if (name.endsWith('L')) {
      const r = p.joints[name.replace(/L$/, 'R') as PoseJoint]!;
      j[name] = [r[0], r[1]];
    }
  }
  for (const side of ['R', 'L'] as const) {
    const given = p.joints[`hand${side}`] ?? (side === 'L' && !p.joints.wristL ? p.joints.handR : undefined);
    if (given) {
      j[`hand${side}`] = [given[0], given[1]];
      hands.add(side);
    }
  }
  return { j, hands };
}

const isFromAbove = (p: Pose2) =>
  p.view === 'front' && p.floor === false && (p.marks ?? []).some((m) => m.type === 'label' && /above/i.test(m.text));

// ------------------------------------------------------------------ solving the missing coordinate

/** Generic offsets child − parent along the missing axis, used when the exercise has no figure in the other view. */
const GENERIC: Record<Mode, Partial<Record<string, number>>> = {
  // side view: missing x (figure's left +). Right-side values; the left side is mirrored.
  side: { 'neck-shoulder': -18.8, 'shoulder-elbow': -3.5, 'elbow-wrist': -2, 'wrist-hand': -0.5, 'pelvis-hip': -9, 'hip-knee': -1, 'knee-ankle': 0, 'ankle-toe': -3 },
  // front view: missing z (forward +).
  front: { 'neck-shoulder': 1, 'shoulder-elbow': 3, 'elbow-wrist': 3, 'wrist-hand': 1, 'hip-knee': 3, 'knee-ankle': -3, 'ankle-toe': 19, 'lumbar-thorax': 1, 'thorax-neck': -1, 'neck-head': 1 },
  // seen from above: missing y (up +).
  top: {},
};
const SPINE = new Set(['pelvis-lumbar', 'lumbar-thorax', 'thorax-neck', 'neck-head']);
const key = (a: PoseJoint, b: PoseJoint) => `${a.replace(/[RL]$/, '')}-${b.replace(/[RL]$/, '')}`;
const sideOf = (j: PoseJoint): 1 | -1 | 0 => (j.endsWith('R') ? 1 : j.endsWith('L') ? -1 : 0);

interface Ref {
  /** Missing-axis coordinate of each joint in the reference figure. */
  m: Record<PoseJoint, number>;
  root: number;
}

/**
 * Solves the missing coordinate bone by bone from the pelvis. (u, v) are the drawing-plane coordinates, m the
 * missing one. Returns (u, v, m) triples with exact bone lengths.
 */
function solve(mode: Mode, j: J2, ref: Ref | null, force: Partial<Record<PoseJoint, 'flip'>> = {}): Record<PoseJoint, V3> {
  const out = {} as Record<PoseJoint, V3>;
  out.pelvis = [j.pelvis[0], j.pelvis[1], ref ? ref.root : 0];
  for (const [p, c] of BONES) {
    const L = boneLength(p, c);
    const k = key(p, c);
    let du = j[c][0] - j[p][0];
    let dv = j[c][1] - j[p][1];
    let l = Math.hypot(du, dv);
    // A side-view spine stays in the middle plane: stretch it to length instead of bending it sideways.
    const keepInPlane = mode === 'side' && SPINE.has(k);
    if (l > L || (keepInPlane && l > 1e-6)) {
      du *= L / l;
      dv *= L / l;
      l = L;
    }
    const miss = l >= L ? 0 : Math.sqrt(L * L - l * l);
    const base: V3 = [out[p][0] + du, out[p][1] + dv, out[p][2]];
    // Where the missing coordinate "should" be: the reference figure's offset, or the generic one.
    const rel = ref ? ref.m[c] - ref.m[p] : (GENERIC[mode][k] ?? 0) * (sideOf(c) === -1 && mode === 'side' ? -1 : 1);
    const want = out[p][2] + rel;
    const cands: V3[] = miss < 1e-6 ? [base] : [[base[0], base[1], base[2] + miss], [base[0], base[1], base[2] - miss]];
    let best = cands[0];
    let bestScore = Infinity;
    for (const cand of cands) {
      let score = Math.abs(cand[2] - want);
      // Elbows and wrists: prefer the straighter limb (the bend is what the drawing shows).
      if (k === 'elbow-wrist' || k === 'wrist-hand') {
        const gp = BONES.find(([, x]) => x === p)![0];
        const a = [out[p][0] - out[gp][0], out[p][1] - out[gp][1], out[p][2] - out[gp][2]];
        const b = [cand[0] - out[p][0], cand[1] - out[p][1], cand[2] - out[p][2]];
        const cos = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b) || 1);
        const bend = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
        score = k === 'wrist-hand' ? bend : score + 0.5 * bend;
      }
      if (score < bestScore - 1e-9) {
        bestScore = score;
        best = cand;
      }
    }
    if (force[c] === 'flip' && cands.length === 2) best = best === cands[0] ? cands[1] : cands[0];
    out[c] = best;
  }
  return out;
}

const LIMBS: Record<string, PoseJoint[]> = {
  armR: ['elbowR', 'wristR', 'handR'],
  armL: ['elbowL', 'wristL', 'handL'],
  legR: ['kneeR', 'ankleR', 'toeR'],
  legL: ['kneeL', 'ankleL', 'toeL'],
};
/** The solved figure in solver space, as 3D joints for the checks (axes only need to be orthonormal). */
function asJoints(ctx: Ctx, s: Record<PoseJoint, V3>): Record<PoseJoint, V3> {
  const out = {} as Record<PoseJoint, V3>;
  for (const k of POSE_JOINTS) out[k] = to3(ctx, ...s[k]);
  return out;
}
/**
 * Solves, then re-solves any limb whose elbow or knee bends the wrong way (or that goes through the floor) with the
 * other toward/away choices for its joints, keeping the combination with the fewest problems.
 */
function fixLimbs(ctx: Ctx, j: J2, ref: Ref | null, wrong: boolean, floor: boolean): Record<PoseJoint, V3> {
  const mode = ctx.mode;
  const limit = wrong ? 15 : 5;
  const bad = (s: Record<PoseJoint, V3>, limb: string): number => {
    const J = asJoints(ctx, s);
    const side = limb.endsWith('R') ? 'R' : 'L';
    let n = limb.startsWith('arm') ? elbowWrongBend(J, side, limit) : kneeWrongBend(J, side, limit);
    if (floor) for (const k of LIMBS[limb]) if (J[k][1] < -0.5) n += 50 - J[k][1];
    return n;
  };
  let force: Partial<Record<PoseJoint, 0 | 1>> = {};
  let best = solve(mode, j, ref);
  for (const limb of Object.keys(LIMBS)) {
    if (!bad(best, limb)) continue;
    const joints = LIMBS[limb];
    let bestScore = bad(best, limb);
    let bestForce = force;
    for (let mask = 1; mask < 1 << joints.length; mask++) {
      const f = { ...force };
      joints.forEach((k, i) => {
        if (mask & (1 << i)) f[k] = 1;
      });
      // force[k] = 1 means "take the other candidate".
      const s = solve(mode, j, ref, Object.fromEntries(Object.keys(f).map((k) => [k, 'flip'])));
      const score = bad(s, limb) + 0.01 * mask;
      if (score < bestScore) {
        bestScore = score;
        bestForce = f;
        best = s;
      }
    }
    force = bestForce;
  }
  return best;
}

// ------------------------------------------------------------------ mapping points, props and marks

interface Ctx {
  mode: Mode;
  /** Missing-axis value for fixed points (the pelvis's). */
  fill: number;
  /** top mode: z = Z0 − flip·(v − B0), x = flip·u (flip −1 when the lifter's head points the other way). */
  Z0: number;
  B0: number;
  flip?: 1 | -1;
}
function to3(c: Ctx, u: number, v: number, m: number): V3 {
  if (c.mode === 'side') return [m, v, u];
  if (c.mode === 'front') return [u, v, m];
  const f = c.flip ?? 1;
  return [f * u, m, c.Z0 - f * (v - c.B0)];
}
function off3(c: Ctx, dx?: number, dy?: number): { dx?: number; dy?: number; dz?: number } {
  const o: { dx?: number; dy?: number; dz?: number } = {};
  if (c.mode === 'side') {
    if (dx) o.dz = dx;
    if (dy) o.dy = dy;
  } else if (c.mode === 'front') {
    if (dx) o.dx = dx;
    if (dy) o.dy = dy;
  } else {
    const f = c.flip ?? 1;
    if (dx) o.dx = f * dx;
    if (dy) o.dz = -f * dy;
  }
  return o;
}
function ref3(c: Ctx, r: Ref2): PointRef {
  if (Array.isArray(r)) return to3(c, r[0], r[1], c.fill);
  if (typeof r === 'string') return r;
  if ('joint' in r) return { joint: r.joint, ...off3(c, r.dx, r.dy) };
  if ('mid' in r) return { mid: r.mid, ...off3(c, r.dx, r.dy) };
  const axis: V3 | undefined = c.mode === 'front' ? [0, 0, 1] : c.mode === 'top' ? [0, 1, 0] : undefined;
  return { along: r.along, t: r.t, ...(r.off ? { off: r.off } : {}), ...(r.off && axis ? { axis } : {}) };
}

const DEG = Math.PI / 180;
function prop3(c: Ctx, p: Prop2, folder: string, j3: Record<PoseJoint, V3>): Prop[] {
  const R = (r: Ref2) => ref3(c, r);
  switch (p.type) {
    case 'pad': {
      const t = p.thickness;
      if (c.mode === 'front' && t && t >= 16) return [{ type: 'pad', from: R(p.from), to: R(p.to), thickness: 8, width: t }];
      return [{ type: 'pad', from: R(p.from), to: R(p.to), ...(t ? { thickness: t } : {}) }];
    }
    case 'frame':
      return [{ type: 'frame', from: R(p.from), to: R(p.to), ...(p.width ? { width: p.width } : {}) }];
    case 'box':
    case 'stack': {
      const at = Array.isArray(p.at) ? p.at : null;
      const w = p.type === 'box' ? p.w : 16;
      if (!at) return [];
      const centre: V3 = c.mode === 'side' ? [0, at[1], at[0] + w / 2] : to3(c, at[0] + w / 2, at[1], c.fill);
      if (p.type === 'stack') return [{ type: 'stack', at: centre, ...(p.h ? { h: p.h } : {}) }];
      const size: V3 = c.mode === 'side' ? [40, p.h, w] : [w, p.h, 40];
      return [{ type: 'box', at: centre, size }];
    }
    case 'barbell': {
      const a = (p.angle ?? 0) * DEG;
      const axis: V3 | undefined = c.mode === 'front' && p.angle ? [Math.cos(a), Math.sin(a), 0] : undefined;
      return [{ type: 'barbell', at: R(p.at), ...(axis ? { axis } : {}), ...(p.plates ? { plates: p.plates } : {}), ...(p.length ? { length: p.length } : {}) }];
    }
    case 'dumbbell': {
      const end = (p.orientation ?? 'end') === 'end';
      const a = (p.angle ?? 0) * DEG;
      let axis: V3;
      if (c.mode === 'side') axis = end ? [1, 0, 0] : [0, Math.sin(a), Math.cos(a)];
      else axis = end ? [0, 0, 1] : [Math.cos(a), Math.sin(a), 0];
      return [{ type: 'dumbbell', at: R(p.at), ...(axis[0] === 1 && axis[1] === 0 && axis[2] === 0 ? {} : { axis }) }];
    }
    case 'cable':
      return [{ type: 'cable', from: R(p.from), to: R(p.to), ...(p.handle ? { handle: p.handle } : {}) }];
    case 'roller':
      return [{ type: 'roller', at: R(p.at), ...(p.r ? { r: p.r } : {}), ...(c.mode === 'front' ? { axis: [0, 0, 1] as V3 } : {}) }];
    case 'bar': {
      if (folder === 'parallel-bar-dip') {
        // Parallel bars run front to back, one under each hand.
        const at = Array.isArray(p.at) ? p.at : null;
        const y = at ? at[1] : 0;
        const z = at && c.mode === 'side' ? at[0] : 0;
        return (['R', 'L'] as const).map((s) => ({ type: 'bar', at: [j3[`wrist${s}`][0], y, z] as V3, axis: [0, 0, 1] as V3, length: 60 }));
      }
      return [{ type: 'bar', at: R(p.at) }];
    }
  }
}
function mark3(c: Ctx, m: Mark2): Mark {
  const R = (r: Ref2) => ref3(c, r);
  switch (m.type) {
    case 'arrow':
      return { type: 'arrow', from: R(m.from), to: R(m.to) };
    case 'line':
      return { type: 'line', from: R(m.from), to: R(m.to), ...(m.dashed ? { dashed: true } : {}) };
    case 'angle':
      return { type: 'angle', at: R(m.at), a: R(m.a), b: R(m.b), ...(m.label ? { label: m.label } : {}) };
    case 'label':
      return { type: 'label', at: R(m.at), text: m.text, ...(m.anchor ? { anchor: m.anchor } : {}) };
  }
}

/** A point on the near (right) side → the same point averaged over both sides. */
function bothRef(r: PointRef): PointRef {
  const isR = (j: string) => j.endsWith('R');
  const L = (j: PoseJoint) => j.replace(/R$/, 'L') as PoseJoint;
  if (typeof r === 'string') return isR(r) ? { mid: [r, L(r)] } : r;
  if (Array.isArray(r) || 'along' in r) return r;
  if ('joint' in r) {
    if (!isR(r.joint)) return r;
    const { joint, ...off } = r;
    return { mid: [joint, L(joint)], ...off };
  }
  return r.mid.every(isR) ? { ...r, mid: [...r.mid, ...r.mid.map(L)] } : r;
}
function mirrorRef(r: PointRef): PointRef {
  const L = (j: PoseJoint) => j.replace(/R$/, 'L') as PoseJoint;
  if (typeof r === 'string') return L(r);
  if (Array.isArray(r)) return [-r[0], r[1], r[2]];
  if ('joint' in r) return { ...r, joint: L(r.joint) };
  if ('mid' in r) return { ...r, mid: r.mid.map(L) };
  return { ...r, along: [L(r.along[0]), L(r.along[1])] };
}
const usesR = (r: PointRef) => /R"/.test(JSON.stringify(r)) && !/L"/.test(JSON.stringify(r));
/**
 * Side-view figures drew one weight for the near hand. In 3D: a barbell sits between both hands; when the far arm
 * copies the near arm, a roller or a two-hand cable handle is centred too and a dumbbell gets a twin in the far hand.
 */
function both(props: Prop[], leftCopied: boolean): Prop[] {
  const out: Prop[] = [];
  for (const p of props) {
    if (p.type === 'barbell') out.push({ ...p, at: bothRef(p.at) });
    else if (leftCopied && p.type === 'roller') out.push({ ...p, at: bothRef(p.at) });
    else if (leftCopied && p.type === 'cable' && (p.handle ?? 'single') !== 'single') out.push({ ...p, from: bothRef(p.from) });
    else if (leftCopied && p.type === 'dumbbell' && usesR(p.at)) out.push(p, { ...p, at: mirrorRef(p.at) });
    else if (leftCopied && p.type === 'cable' && usesR(p.from)) out.push(p, { ...p, from: mirrorRef(p.from), to: mirrorRef(p.to) });
    else out.push(p);
  }
  return out;
}

// ------------------------------------------------------------------ choosing the reference figure

function meanAbs(a: number[], b: number[]): number {
  return a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0) / a.length;
}

const CORE: PoseJoint[] = ['head', 'neck', 'thorax', 'lumbar', 'pelvis', 'shoulderR', 'elbowR', 'wristR', 'hipR', 'kneeR', 'ankleR', 'shoulderL', 'elbowL', 'wristL', 'hipL', 'kneeL', 'ankleL'];

function pickRef(mode: Mode, j: J2, others: { j: J2; pose: Pose2 }[]): { j: J2; pose: Pose2 } | null {
  let best: { j: J2; pose: Pose2 } | null = null;
  let bestD = Infinity;
  for (const o of others) {
    let d: number;
    if (mode === 'top') {
      const Z0 = o.j.pelvis[0];
      const B0 = j.pelvis[1];
      d = Math.min(
        ...[1, -1].map((f) =>
          meanAbs(
            CORE.map((k) => Z0 - f * (j[k][1] - B0)),
            CORE.map((k) => o.j[k][0]),
          ),
        ),
      );
    } else {
      d = meanAbs(
        CORE.map((k) => j[k][1]),
        CORE.map((k) => o.j[k][1]),
      );
    }
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  return best;
}

// ------------------------------------------------------------------ main

function convertFolder(folder: string, poses: Map<string, Pose2>): Map<string, Pose> {
  const parsed = new Map([...poses].map(([n, p]) => [n, { pose: p, ...joints2d(p) }]));
  const sides = [...parsed.values()].filter((x) => x.pose.view === 'side');
  const fronts = [...parsed.values()].filter((x) => x.pose.view === 'front' && !isFromAbove(x.pose));
  const out = new Map<string, Pose>();

  const convertOne = (name: string): Pose => {
    const { pose, j, hands } = parsed.get(name)!;
    const mode: Mode = pose.view === 'side' ? 'side' : isFromAbove(pose) ? 'top' : 'front';
    const refFig = pickRef(mode, j, mode === 'side' ? fronts : sides);
    let ref: Ref | null = null;
    if (refFig) {
      const m = {} as Record<PoseJoint, number>;
      for (const k of POSE_JOINTS) {
        const p = refFig.j[k] ?? refFig.j[k.replace('hand', 'wrist') as PoseJoint];
        m[k] = mode === 'top' ? p[1] : p[0];
      }
      ref = { m, root: mode === 'side' ? 0 : m.pelvis };
    }
    // Solve with all joints (hands filled along the forearm when not given), then drop hands that were not given.
    const full = { ...j };
    for (const s of ['R', 'L'] as const) {
      if (!full[`hand${s}`]) {
        const w = full[`wrist${s}`];
        const e = full[`elbow${s}`];
        const d = Math.hypot(w[0] - e[0], w[1] - e[1]) || 1;
        full[`hand${s}`] = [w[0] + ((w[0] - e[0]) / d) * 7.5, w[1] + ((w[1] - e[1]) / d) * 7.5];
      }
    }
    // Seen from above: put the head on the same end as in the side-view figure (turning the default camera if needed).
    const flip: 1 | -1 = mode === 'top' && refFig && Math.sign(refFig.j.head[0] - refFig.j.pelvis[0]) === Math.sign(j.head[1] - j.pelvis[1]) ? -1 : 1;
    const ctx: Ctx = { mode, fill: ref ? ref.root : 0, Z0: refFig ? refFig.j.pelvis[0] : 0, B0: j.pelvis[1], flip };
    const solved = fixLimbs(ctx, full, ref, name.endsWith('-wrong'), (pose.floor ?? true) && mode !== 'top');
    const joints: Partial<Record<PoseJoint, V3>> = {};
    for (const k of POSE_JOINTS) {
      if ((k === 'handR' && !hands.has('R')) || (k === 'handL' && !hands.has('L'))) continue;
      const [u, v, m] = solved[k];
      joints[k] = to3(ctx, u, v, m);
    }
    let floor = pose.floor;
    if (mode === 'top' && refFig) floor = refFig.pose.floor;
    // Toes under the floor are turned up onto it (same length, same horizontal direction).
    if (floor ?? true) {
      for (const s of ['R', 'L'] as const) {
        const a = joints[`ankle${s}`]!;
        const t = joints[`toe${s}`]!;
        if (t[1] >= 0) continue;
        const dy = Math.max(1.5, 0) - a[1];
        const h = Math.hypot(t[0] - a[0], t[2] - a[2]) || 1;
        const reach = Math.sqrt(Math.max(0, 19.5 * 19.5 - dy * dy));
        joints[`toe${s}`] = [a[0] + ((t[0] - a[0]) / h) * reach, a[1] + dy, a[2] + ((t[2] - a[2]) / h) * reach];
      }
    }
    // A figure whose lowest point ended up a little under the floor is lifted onto it.
    const minY = Math.min(...Object.values(joints).map((p) => p[1]));
    if ((floor ?? true) && minY < 0 && minY > -10) for (const p of Object.values(joints)) p[1] -= minY;
    const j3 = normalizePose({ view: 'side', joints } as Pose).joints;
    const leftCopied = mode === 'side' && !pose.joints.shoulderL;
    let props: Prop[];
    if (mode === 'top' && refFig) {
      // Same equipment as the side-view figure it was matched to.
      const sideCtx: Ctx = { mode: 'side', fill: 0, Z0: 0, B0: 0 };
      const refCopied = !refFig.pose.joints.shoulderL;
      props = (refFig.pose.props ?? []).flatMap((p) => both(prop3(sideCtx, p, folder, j3), refCopied));
    } else props = (pose.props ?? []).flatMap((p) => (mode === 'side' ? both(prop3(ctx, p, folder, j3), leftCopied) : prop3(ctx, p, folder, j3)));
    const marks = (pose.marks ?? []).map((m) => mark3(ctx, m));
    return {
      view: mode,
      ...(flip === -1 ? { camera: { yaw: 180, pitch: 90 } } : {}),
      ...(floor === false ? { floor: false } : {}),
      note: `auto-converted${pose.note ? ` | ${pose.note}` : ''}`,
      joints,
      ...(props.length ? { props } : {}),
      ...(marks.length ? { marks } : {}),
    };
  };
  for (const name of parsed.keys()) out.set(name, convertOne(name));
  return out;
}

const all = load2d();
let problems = 0;
let written = 0;
for (const [folder, poses] of all) {
  if (!flag('force') && existsSync(join(ROOT, 'scripts', 'media', 'poses3d', `${folder}.ts`))) {
    console.log(`${folder}: skipped (has a poses3d generator)`);
    continue;
  }
  const converted = convertFolder(folder, poses);
  const msgs: string[] = [];
  for (const [name, pose] of converted) {
    const r = PoseSchema.safeParse(JSON.parse(formatPose(pose)));
    if (!r.success) {
      msgs.push(`${name}: schema: ${r.error.issues[0].path.join('.')} ${r.error.issues[0].message}`);
      continue;
    }
    for (const e of checkPose(r.data, { wrongFigure: name.endsWith('-wrong') })) msgs.push(`${name}: ${e}`);
    if (/NaN|Infinity/.test(renderPoseSvg(r.data))) msgs.push(`${name}: renders NaN`);
  }
  problems += msgs.length;
  console.log(`${folder}: ${converted.size} poses${msgs.length ? `, ${msgs.length} problem(s)` : ''}`);
  for (const m of msgs) console.log(`  ${m}`);
  if (flag('dry')) continue;
  const dir = join(ROOT, 'data', 'poses', folder);
  mkdirSync(dir, { recursive: true });
  for (const [name, pose] of converted) {
    writeFileSync(join(dir, `${name}.json`), formatPose(pose));
    written++;
  }
}
console.log(`\n${written} files written, ${problems} problem(s)`);
