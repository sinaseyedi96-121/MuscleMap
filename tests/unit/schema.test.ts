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
  it('requires all left joints or none in side view', () => {
    const r = PoseSchema.safeParse({
      view: 'side',
      joints: {
        head: [0, 166], neck: [0, 148], thorax: [0, 125], lumbar: [0, 108], pelvis: [0, 93],
        shoulderR: [0, 143], elbowR: [0, 110], wristR: [0, 84], hipR: [0, 93], kneeR: [0, 50], ankleR: [0, 7], toeR: [19, 3],
        kneeL: [2, 50],
      },
    });
    expect(r.success).toBe(false);
  });
});
