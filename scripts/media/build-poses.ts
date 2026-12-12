/**
 * Writes the 3D pose figures of one or more exercises from their fk3d generators.
 *
 *   npx tsx scripts/media/build-poses.ts barbell-bench-press [push-up ...]
 *   npx tsx scripts/media/build-poses.ts barbell-bench-press --dry     # check only, write nothing
 *
 * Each module scripts/media/poses3d/<exercise-id>.ts default-exports a function returning { "<pose name>": Pose }:
 * start, end, optional mid, "<mistake-id>-wrong" / "-right" per mistake, "var-<variation-id>" per variation figure.
 * Every pose is checked (schema; bones within ±1.5 cm; no elbow or knee bent the wrong way; nothing under the floor)
 * and compared with what data/exercises/<id>.json (if it exists) and docs/build/v2/pose-plan.json ask for, before
 * anything is written to data/poses/<id>/. Files of that folder the module no longer makes are listed (delete them
 * if they are leftovers). Then check every camera: npx tsx scripts/media/preview3d.ts <id>
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkPose, renderPoseSvg, VIEW_CAMERAS } from '../../src/lib/pose';
import { PoseSchema, type Pose } from '../../src/schema/pose';
import { formatPose } from './format';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const args = process.argv.slice(2);
const dry = args.includes('--dry');
const ids = args.filter((a) => !a.startsWith('--'));
if (!ids.length) {
  console.error('usage: build-poses.ts <exercise-id> [...] [--dry]');
  process.exit(2);
}

function wanted(id: string): Set<string> {
  const want = new Set(['start', 'end']);
  const exFile = join(ROOT, 'data', 'exercises', `${id}.json`);
  if (existsSync(exFile)) {
    const ex = JSON.parse(readFileSync(exFile, 'utf8')) as {
      media?: { animation?: { start: string; end: string; mid?: string } };
      mistakes?: { figureWrong: string; figureRight: string }[];
      variations?: { pose?: string; animation?: { start: string; end: string; mid?: string } }[];
    };
    const refs = [ex.media?.animation?.start, ex.media?.animation?.end, ex.media?.animation?.mid, ...(ex.mistakes ?? []).flatMap((m) => [m.figureWrong, m.figureRight]), ...(ex.variations ?? []).flatMap((v) => [v.pose, v.animation?.start, v.animation?.end, v.animation?.mid])];
    for (const r of refs) if (r?.startsWith(`${id}/`)) want.add(r.slice(id.length + 1));
  }
  const planFile = join(ROOT, 'docs', 'build', 'v2', 'pose-plan.json');
  if (existsSync(planFile)) {
    const plan = JSON.parse(readFileSync(planFile, 'utf8')) as Record<string, { mid?: string; mistakes?: Record<string, unknown>; variations?: Record<string, unknown> }>;
    const p = plan[id];
    if (p?.mid) want.add('mid');
    for (const m of Object.keys(p?.mistakes ?? {})) want.add(`${m}-wrong`).add(`${m}-right`);
    // A variation whose plan entry starts with "Reuses" shows another exercise's figure: nothing to draw here.
    // Once the exercise file exists it decides the variation figures (var-<id>-start / -end since v3), not the plan.
    if (!existsSync(exFile)) for (const [v, text] of Object.entries(p?.variations ?? {})) if (!/^Reuses/.test(String(text))) want.add(`var-${v}`);
  }
  return want;
}

let failed = false;
for (const id of ids) {
  const file = join(HERE, 'poses3d', `${id}.ts`);
  if (!existsSync(file)) {
    console.log(`\n${id}: no generator at scripts/media/poses3d/${id}.ts`);
    failed = true;
    continue;
  }
  let poses: Record<string, Pose>;
  try {
    const mod = (await import(pathToFileURL(file).href)) as { default: () => Record<string, Pose> };
    poses = mod.default();
  } catch (e) {
    console.log(`\n${id}: generator failed: ${(e as Error).message}`);
    failed = true;
    continue;
  }
  const problems: string[] = [];
  const notes: string[] = [];
  const want = wanted(id);
  for (const name of want) if (!poses[name]) problems.push(`missing pose "${name}" (asked for by the exercise file or the pose plan)`);
  for (const name of Object.keys(poses)) if (!want.has(name) && name !== 'mid') notes.push(`"${name}" is not referenced yet`);

  for (const [name, pose] of Object.entries(poses)) {
    const r = PoseSchema.safeParse(JSON.parse(formatPose(pose)));
    if (!r.success) {
      problems.push(`${name}: ${r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
      continue;
    }
    for (const p of checkPose(r.data, { wrongFigure: name.endsWith('-wrong') })) problems.push(`${name}: ${p}`);
    for (const cam of Object.values(VIEW_CAMERAS)) {
      if (/NaN|Infinity/.test(renderPoseSvg(r.data, { camera: cam }))) {
        problems.push(`${name}: renders NaN/Infinity`);
        break;
      }
    }
  }
  const dir = join(ROOT, 'data', 'poses', id);
  if (existsSync(dir)) {
    const stale = readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => f.replace(/\.json$/, ''))
      .filter((n) => !poses[n]);
    if (stale.length) notes.push(`files in data/poses/${id}/ not made by the generator: ${stale.join(', ')}`);
  }

  console.log(`\n${id}: ${Object.keys(poses).length} poses`);
  for (const n of notes) console.log(`  note  ${n}`);
  for (const p of problems) console.log(`  ERROR ${p}`);
  if (problems.length) {
    failed = true;
    continue;
  }
  if (dry) continue;
  mkdirSync(dir, { recursive: true });
  for (const [name, pose] of Object.entries(poses)) writeFileSync(join(dir, `${name}.json`), formatPose(pose));
  console.log(`  wrote data/poses/${id}/ (${Object.keys(poses).join(', ')})`);
}
process.exit(failed ? 1 : 0);
