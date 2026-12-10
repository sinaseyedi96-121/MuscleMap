import { describe, expect, it } from 'vitest';
import { poseFiles, readJson } from '../../scripts/lib/files';
import { BONES, normalizePose, poseAtProgress, renderPoseSvg, type NormalizedPose } from '../../src/lib/pose';
import { PoseSchema } from '../../src/schema/pose';

const load = (ref: string): NormalizedPose => {
  const file = poseFiles().get(ref);
  if (!file) throw new Error(`missing pose ${ref}`);
  return normalizePose(PoseSchema.parse(readJson(file).data));
};
const boneLengths = (p: NormalizedPose) =>
  BONES.map(([a, b]) => Math.hypot(p.joints[a][0] - p.joints[b][0], p.joints[a][1] - p.joints[b][1]));

describe('pose figures', () => {
  const start = load('barbell-curl/start');
  const end = load('barbell-curl/end');

  it('normalizes to all 21 joints with finite coordinates', () => {
    expect(Object.keys(start.joints)).toHaveLength(21);
    for (const [x, y] of Object.values(start.joints)) {
      expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
    }
  });

  it('renders a self-contained SVG without ids, styles or scripts', () => {
    const svg = renderPoseSvg(start, { title: 'Start', rings: [{ at: 'elbowR', kind: 'wrong' }] });
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).not.toMatch(/NaN|Infinity|<script|<style| id="/);
  });

  it('keeps bone lengths while animating', () => {
    const a = boneLengths(start);
    const b = boneLengths(end);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const frame = boneLengths(poseAtProgress({ start, end }, t));
      frame.forEach((l, i) => {
        const lo = Math.min(a[i], b[i]) - 0.5;
        const hi = Math.max(a[i], b[i]) + 0.5;
        expect(l).toBeGreaterThanOrEqual(lo);
        expect(l).toBeLessThanOrEqual(hi);
      });
    }
  });

  it('starts and ends on the keyframes', () => {
    const first = poseAtProgress({ start, end }, 0);
    const last = poseAtProgress({ start, end }, 1);
    for (const j of Object.keys(start.joints) as (keyof typeof start.joints)[]) {
      expect(first.joints[j][0]).toBeCloseTo(start.joints[j][0], 1);
      expect(last.joints[j][1]).toBeCloseTo(end.joints[j][1], 1);
    }
  });
});
