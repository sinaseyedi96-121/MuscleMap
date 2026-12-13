import { describe, expect, it } from 'vitest';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { poseFiles, readJson } from '../../scripts/lib/files';
import { normalizePose, poseAtProgress, renderPoseSvg, VIEW_CAMERAS, type NormalizedPose } from '../../src/lib/pose';
import { DEEP_MUSCLES, MUSCLE_PATCHES } from '../../src/lib/pose/muscles';
import { PoseSchema } from '../../src/schema/pose';
import type { Role } from '../../src/schema/constants';

const muscles = readJson(join('data', 'muscles.json')).data as { id: string; layer: string }[];
const exercises = readdirSync(join('data', 'exercises')).map(
  (f) => readJson(join('data', 'exercises', f)).data as { id: string; muscles: Record<string, string[]>; media: { animation?: { start: string; end: string; mid?: string } } },
);
const files = poseFiles();
const cache = new Map<string, NormalizedPose>();
const load = (ref: string): NormalizedPose => {
  if (!cache.has(ref)) cache.set(ref, normalizePose(PoseSchema.parse(readJson(files.get(ref)!).data)));
  return cache.get(ref)!;
};
const rolesOf = (m: Record<string, string[]>): Record<string, Role> => {
  const r: Record<string, Role> = {};
  for (const id of m.stabilizers) r[id] = 'stabilizer';
  for (const id of m.secondary) r[id] = 'secondary';
  for (const id of m.primary) r[id] = 'primary';
  return r;
};

describe('muscles on the 3D figure', { timeout: 60_000 }, () => {
  it('every muscle of the app has a shape, and the deep list matches the data', () => {
    expect(Object.keys(MUSCLE_PATCHES).sort()).toEqual(muscles.map((m) => m.id).sort());
    expect([...DEEP_MUSCLES].sort()).toEqual(muscles.filter((m) => m.layer === 'deep').map((m) => m.id).sort());
  });

  it("every exercise's animation renders with its muscles from every camera, without NaN", () => {
    for (const ex of exercises) {
      const a = ex.media.animation;
      if (!a) continue;
      const k = { start: load(a.start), end: load(a.end), mid: a.mid ? load(a.mid) : undefined };
      const roles = rolesOf(ex.muscles);
      for (const t of [0, 0.5, 1])
        for (const cam of Object.values(VIEW_CAMERAS)) {
          const svg = renderPoseSvg(poseAtProgress(k, t), { camera: cam, muscles: roles });
          expect(svg, `${ex.id} t=${t}`).not.toMatch(/NaN|Infinity/);
        }
    }
  });

  it('shows the primary muscles in red somewhere in the start or end pose', () => {
    for (const ex of exercises) {
      const a = ex.media.animation;
      if (!a) continue;
      const svgs = [a.start, a.end].flatMap((r) => Object.values(VIEW_CAMERAS).map((cam) => renderPoseSvg(load(r), { camera: cam, muscles: rolesOf(ex.muscles) })));
      expect(svgs.some((s) => s.includes('fill="#E8442E"')), ex.id).toBe(true);
    }
  });

  it('leaves the plain figure unchanged when muscles are off', () => {
    const p = load('barbell-curl/start');
    expect(renderPoseSvg(p)).not.toContain('pm-hatch');
    expect(renderPoseSvg(p, { muscles: {} })).toContain('pm-hatch');
  });
});
