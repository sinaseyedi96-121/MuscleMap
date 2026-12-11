import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PATHS } from '../../scripts/lib/files';
import { ExerciseSchema } from '../../src/schema/exercise';
import { PoseSchema } from '../../src/schema/pose';

const example = () => JSON.parse(readFileSync(join(PATHS.exercises, 'barbell-curl.json'), 'utf8'));
const messages = (data: unknown) => {
  const r = ExerciseSchema.safeParse(data);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe('exercise schema', () => {
  it('accepts the reference exercise', () => {
    expect(messages(example())).toEqual([]);
  });

  it('rejects a muscle listed in two roles', () => {
    const ex = example();
    ex.muscles.secondary.push(ex.muscles.primary[0]);
    expect(messages(ex).join()).toMatch(/more than one role/);
  });

  it('needs a variationNote when there are fewer than 2 variations', () => {
    const ex = example();
    ex.variations = ex.variations.slice(0, 1);
    expect(messages(ex).join()).toMatch(/variationNote/);
    ex.variationNote = 'No meaningful variation changes which muscles work.';
    expect(messages(ex)).toEqual([]);
  });

  it('needs 2 to 4 mistakes', () => {
    const ex = example();
    ex.mistakes = ex.mistakes.slice(0, 1);
    expect(messages(ex).length).toBeGreaterThan(0);
  });

  it('rejects unknown fields and photo licenses', () => {
    const ex = example();
    ex.media.photos = [
      {
        src: 'barbell-curl/start.webp',
        alt: 'Person holding a barbell',
        phase: 'start',
        credit: 'Someone',
        license: 'All rights reserved',
        licenseUrl: 'https://example.org/license',
        sourceUrl: 'https://example.org/photo',
      },
    ];
    ex.emgPercent = 80;
    const m = messages(ex).join();
    expect(m).toMatch(/emgPercent|Unrecognized/i);
    expect(m).toMatch(/Invalid option|expected one of/i);
  });
});

describe('pose schema', () => {
  const joints = {
    head: [0, 166, 1], neck: [0, 148, 0], thorax: [0, 125, 1], lumbar: [0, 108, 0], pelvis: [0, 93, 0],
    shoulderR: [-18.8, 143, 1], elbowR: [-22.6, 110.2, 0], wristR: [-24.6, 84.3, 1.5], hipR: [-9, 93, 0], kneeR: [-10, 49, 1.5], ankleR: [-10, 7, 0], toeR: [-13, 3, 19],
    shoulderL: [18.8, 143, 1], elbowL: [22.6, 110.2, 0], wristL: [24.6, 84.3, 1.5], hipL: [9, 93, 0], kneeL: [10, 49, 1.5], ankleL: [10, 7, 0], toeL: [13, 3, 19],
  };
  it('accepts a complete 3D pose', () => {
    expect(PoseSchema.safeParse({ view: 'three-quarter', joints }).success).toBe(true);
  });
  it('requires every joint (hands are optional) and three coordinates', () => {
    const { kneeL: _kneeL, ...missing } = joints;
    expect(PoseSchema.safeParse({ view: 'side', joints: missing }).success).toBe(false);
    expect(PoseSchema.safeParse({ view: 'side', joints: { ...joints, kneeL: [10, 49] } }).success).toBe(false);
  });
  it('rejects an unknown view', () => {
    expect(PoseSchema.safeParse({ view: 'above', joints }).success).toBe(false);
  });
});
