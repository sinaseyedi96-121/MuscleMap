/**
 * Media coverage report: what each exercise still lacks.
 *
 *   npx tsx scripts/media/coverage.ts            # every exercise with something missing, then totals
 *   npx tsx scripts/media/coverage.ts push-up    # only these exercises
 *
 * Per exercise: variations with no animation (and no figure at all), figures of its own folder without palms,
 * and whether it has a photo. Figures that show no hands at work (e.g. a hip-adduction machine with hands on the
 * thighs) still count: give their palms anyway, the hands are on screen.
 */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PATHS, readJson } from '../lib/files';
import type { Exercise } from '../../src/schema/exercise';

const want = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const files = readdirSync(PATHS.exercises)
  .filter((f) => f.endsWith('.json'))
  .sort();
const tot = { ex: 0, vars: 0, varNoAnim: 0, varNoFig: 0, figs: 0, figNoPalms: 0, noPhoto: 0 };
for (const f of files) {
  const ex = readJson(join(PATHS.exercises, f)).data as Exercise;
  if (want.length && !want.includes(ex.id)) continue;
  tot.ex++;
  const lines: string[] = [];
  const noAnim = ex.variations.filter((v) => !v.animation);
  const noFig = ex.variations.filter((v) => !v.animation && !v.pose);
  tot.vars += ex.variations.length;
  tot.varNoAnim += noAnim.length;
  tot.varNoFig += noFig.length;
  if (noAnim.length) lines.push(`variations without animation: ${noAnim.map((v) => v.id + (v.pose ? '' : ' (no figure)')).join(', ')}`);
  const dir = join(PATHS.poses, ex.id);
  if (existsSync(dir)) {
    const names = readdirSync(dir).filter((x) => x.endsWith('.json'));
    const missing = names.filter((n) => {
      const p = readJson(join(dir, n)).data as { palms?: { R?: unknown; L?: unknown } };
      return !(p.palms?.R && p.palms?.L);
    });
    tot.figs += names.length;
    tot.figNoPalms += missing.length;
    if (missing.length) lines.push(`figures without both palms (${missing.length}/${names.length}): ${missing.map((n) => n.replace(/\.json$/, '')).join(', ')}`);
  }
  if (!ex.media.photos.length) {
    tot.noPhoto++;
    lines.push('no photo');
  }
  if (lines.length) console.log(`${ex.id}\n  ${lines.join('\n  ')}`);
}
console.log(
  `\n${tot.ex} exercises · variations ${tot.vars - tot.varNoAnim}/${tot.vars} animated (${tot.varNoFig} with no figure) · figures with palms ${tot.figs - tot.figNoPalms}/${tot.figs} · photos ${tot.ex - tot.noPhoto}/${tot.ex}`,
);
