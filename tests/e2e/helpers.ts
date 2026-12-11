import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';

const DATA = join(process.cwd(), 'data');

export interface ExerciseData {
  id: string;
  name: string;
  aliases: string[];
  steps: { beginner: string[]; advanced: string[] };
  variations: { id: string; label: string }[];
  mistakes: { id: string; title: string }[];
  detailRegion: string;
}

export const readExercise = (id: string): ExerciseData => JSON.parse(readFileSync(join(DATA, 'exercises', `${id}.json`), 'utf8'));
export const exerciseIds = (): string[] =>
  readdirSync(join(DATA, 'exercises'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.replace(/\.json$/, ''));

/**
 * Finds a point that is really inside a tappable muscle region of the visible figure
 * (a bounding-box center can fall between the left and right halves of a muscle).
 */
export async function findMusclePoint(page: Page, scope: string): Promise<{ id: string; x: number; y: number }> {
  const hit = await page.evaluate((sel) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    for (const g of Array.from(document.querySelectorAll(`${sel} [data-muscle][role="button"]`))) {
      for (const shape of Array.from(g.querySelectorAll('path, polygon, ellipse, circle, rect'))) {
        const r = shape.getBoundingClientRect();
        if (r.width < 10 || r.height < 10) continue;
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        if (x < 0 || y < 0 || x > vw || y > vh) continue;
        const top = document.elementFromPoint(x, y)?.closest('[data-muscle][role="button"]');
        if (top === g) return { id: g.getAttribute('data-muscle') ?? '', x, y };
      }
    }
    return null;
  }, scope);
  if (!hit) throw new Error(`no tappable muscle found in ${scope}`);
  return hit;
}
