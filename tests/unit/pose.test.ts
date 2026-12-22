import { describe, expect, it } from 'vitest';
import { poseFiles, readJson } from '../../scripts/lib/files';
import {
  basisOf,
  BONES,
  boneLength,
  checkPose,
  normalizePose,
  poseAtProgress,
  poseBounds,
  project,
  renderPoseSvg,
  STANDING,
  VIEW_CAMERAS,
  type NormalizedPose,
  type V3,
} from '../../src/lib/pose';
import { PoseSchema, type Pose } from '../../src/schema/pose';

const load = (ref: string): NormalizedPose => {
  const file = poseFiles().get(ref);
  if (!file) throw new Error(`missing pose ${ref}`);
  return normalizePose(PoseSchema.parse(readJson(file).data));
};
const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const standing = (): Pose => ({ view: 'front', joints: Object.fromEntries(Object.entries(STANDING).map(([k, v]) => [k, [...v]])) as Pose['joints'] });

describe('camera projection', () => {
  const p: V3 = [10, 20, 30];
  it('front view: x right, y up, nearer = +z', () => {
    expect(project(basisOf(VIEW_CAMERAS.front), p).map((n) => +n.toFixed(6))).toEqual([10, 20, 30]);
  });
  it("side view is seen from the figure's right: forward (+z) is screen right, the right side (−x) is near", () => {
    const [sx, sy, depth] = project(basisOf(VIEW_CAMERAS.side), p);
    expect(sx).toBeCloseTo(30);
    expect(sy).toBeCloseTo(20);
    expect(depth).toBeCloseTo(-10);
  });
  it('top view looks down: the figure faces the bottom of the screen, height is depth', () => {
    const [sx, sy, depth] = project(basisOf(VIEW_CAMERAS.top), p);
    expect(sx).toBeCloseTo(10);
    expect(sy).toBeCloseTo(-30);
    expect(depth).toBeCloseTo(20);
  });
  it('keeps lengths (orthographic) in any camera', () => {
    const b = basisOf({ yaw: 37, pitch: 23 });
    const q = project(b, p);
    expect(Math.hypot(...q)).toBeCloseTo(Math.hypot(...p));
  });
});

describe('pose checks', () => {
  it('the standing reference pose is valid', () => {
    expect(checkPose(standing())).toEqual([]);
  });
  it('reports a bone that is too long', () => {
    const p = standing();
    p.joints.wristR = [-24.6, 80, 1.5];
    expect(checkPose(p).some((m) => m.startsWith('bone elbowR-wristR'))).toBe(true);
  });
  it('reports a knee bent the wrong way', () => {
    const p = standing();
    // Knee pushed 10 cm backwards: the shank swings forward of the thigh line.
    p.joints.kneeR = [-10, 50.5, -9];
    p.joints.ankleR = [-10, 7.6, -3];
    const problems = checkPose(p);
    expect(problems.some((m) => m.startsWith('kneeR bends the wrong way'))).toBe(true);
  });
  it('reports a joint under the floor', () => {
    const p = standing();
    for (const v of Object.values(p.joints)) v![1] -= 5;
    expect(checkPose(p).some((m) => m.includes('below the floor'))).toBe(true);
  });
});

describe('pose figures', () => {
  const start = load('barbell-curl/start');
  const end = load('barbell-curl/end');

  it('normalizes to all 21 joints with finite 3D coordinates', () => {
    expect(Object.keys(start.joints)).toHaveLength(21);
    for (const p of Object.values(start.joints)) {
      expect(p).toHaveLength(3);
      expect(p.every(Number.isFinite)).toBe(true);
    }
  });

  it('renders a self-contained SVG without ids, styles or scripts from every preset camera', () => {
    for (const cam of Object.values(VIEW_CAMERAS)) {
      const svg = renderPoseSvg(start, { camera: cam, title: 'Start', rings: [{ at: 'elbowR', kind: 'wrong' }] });
      expect(svg.startsWith('<svg')).toBe(true);
      expect(svg).not.toMatch(/NaN|Infinity|<script|<style| id="/);
    }
  });

  it('is deterministic', () => {
    expect(renderPoseSvg(end, { camera: VIEW_CAMERAS['three-quarter'] })).toBe(renderPoseSvg(end, { camera: VIEW_CAMERAS['three-quarter'] }));
  });

  it('keeps every bone length constant while animating', () => {
    for (const t of [0, 0.2, 0.4, 0.5, 0.6, 0.8, 1]) {
      const frame = poseAtProgress({ start, end }, t);
      for (const [a, b] of BONES) {
        if (a.startsWith('wrist') && b.startsWith('hand')) continue;
        expect(Math.abs(dist(frame.joints[a], frame.joints[b]) - boneLength(a, b))).toBeLessThan(1.6);
        const l0 = dist(start.joints[a], start.joints[b]);
        const l1 = dist(end.joints[a], end.joints[b]);
        const l = dist(frame.joints[a], frame.joints[b]);
        expect(l).toBeGreaterThanOrEqual(Math.min(l0, l1) - 1e-6);
        expect(l).toBeLessThanOrEqual(Math.max(l0, l1) + 1e-6);
      }
    }
  });

  it('starts and ends on the keyframes', () => {
    const first = poseAtProgress({ start, end }, 0);
    const last = poseAtProgress({ start, end }, 1);
    for (const j of Object.keys(start.joints) as (keyof typeof start.joints)[]) {
      for (let i = 0; i < 3; i++) {
        expect(first.joints[j][i]).toBeCloseTo(start.joints[j][i], 5);
        expect(last.joints[j][i]).toBeCloseTo(end.joints[j][i], 5);
      }
    }
  });

  it('passes a mid keyframe without a sudden change of speed', () => {
    const k = { start: load('pull-up/start'), mid: load('pull-up/mid'), end: load('pull-up/end') };
    const at = (t: number) => poseAtProgress(k, t).joints.elbowR;
    const h = 0.002;
    let worst = 0;
    for (let t = 0.3; t <= 0.7; t += h) {
      const [a, b, c] = [at(t - h), at(t), at(t + h)];
      const step = Math.hypot(...a.map((v, i) => c[i] - 2 * b[i] + v));
      worst = Math.max(worst, step / h);
    }
    // Change of velocity (cm per unit of progress) within one tiny step: a corner would show up as a large jump.
    expect(worst).toBeLessThan(3);
  });

  it('frames barbells on the body: a 2 m bar does not shrink the figure', () => {
    const b = poseBounds(start, VIEW_CAMERAS.front);
    expect(b.maxX - b.minX).toBeLessThan(130);
  });
});
