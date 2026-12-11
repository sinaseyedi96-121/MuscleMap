/**
 * Writes the pose figures of one or more exercises from their authoring modules.
 *
 *   npx tsx scripts/media/build-poses.ts barbell-bench-press [push-up ...]
 *   npx tsx scripts/media/build-poses.ts barbell-bench-press --dry     # check only, write nothing
 *
 * Each module scripts/media/poses/<exercise-id>.ts default-exports a function returning
 * { "<pose name>": Pose } (start, end, optional mid, and "<mistake-id>-wrong" / "-right" per planned mistake).
 * Every pose is checked against the schema, the mannequin's bone lengths (no bone longer than canonical
 * + 0.6 cm) and the mistake plan before anything is written to data/poses/<exercise-id>/.
 * A module may also export `stretch`: ["<pose>:<jointA>-<jointB>", ...] for bones that are deliberately
 * drawn longer (e.g. a twisted torso seen from the side); those get the validator's limit (1.2 × length + 2).
 * The JSON files are what the app uses; this script is only an authoring aid.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BONES, BONE_LENGTH, boneKey, normalizePose, renderPoseSvg } from '../../src/lib/pose';
import { PoseSchema, type Pose } from '../../src/schema/pose';
import { formatPose } from './fk';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const plan = JSON.parse(readFileSync(join(ROOT, 'docs', 'build', 'mistake-plan.json'), 'utf8')) as Record<
  string,
  { id: string; view: 'side' | 'front' }[]
>;

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const ids = args.filter((a) => !a.startsWith('--'));
if (!ids.length) {
  console.error('usage: build-poses.ts <exercise-id> [...] [--dry]');
  process.exit(2);
}

let failed = false;
for (const id of ids) {
  const mod = (await import(pathToFileURL(join(HERE, 'poses', `${id}.ts`)).href)) as {
    default: () => Record<string, Pose>;
    stretch?: string[];
  };
  const poses = mod.default();
  const problems: string[] = [];
  const notes: string[] = [];

  const planned = plan[id];
  if (!planned) problems.push(`"${id}" is not in the mistake plan`);
  const want = new Map<string, 'side' | 'front' | undefined>([
    ['start', undefined],
    ['end', undefined],
  ]);
  for (const m of planned ?? []) {
    want.set(`${m.id}-wrong`, m.view);
    want.set(`${m.id}-right`, m.view);
  }
  for (const name of want.keys()) if (!poses[name]) problems.push(`missing pose "${name}"`);
  for (const name of Object.keys(poses)) if (!want.has(name) && name !== 'mid') problems.push(`unexpected pose "${name}"`);

  for (const [name, pose] of Object.entries(poses)) {
    const r = PoseSchema.safeParse(pose);
    if (!r.success) {
      problems.push(`${name}: ${r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
      continue;
    }
    const plannedView = want.get(name);
    if (plannedView && plannedView !== pose.view) problems.push(`${name}: plan says view "${plannedView}", pose uses "${pose.view}"`);
    const n = normalizePose(r.data);
    const short: string[] = [];
    for (const [a, b] of BONES) {
      const l = Math.hypot(n.joints[a][0] - n.joints[b][0], n.joints[a][1] - n.joints[b][1]);
      const canon = BONE_LENGTH[boneKey(a, b)][n.view];
      // Strict for bones written in the file; far-side bones copied by the renderer get the validator's limit.
      const written = a in r.data.joints && b in r.data.joints;
      const stretched = (mod.stretch ?? []).includes(`${name}:${a}-${b}`);
      const max = written && !stretched ? canon + 0.6 : canon * 1.2 + 2;
      if (l > max) problems.push(`${name}: bone ${a}-${b} is ${l.toFixed(1)} cm (mannequin ${canon})`);
      else if (written && l < canon * 0.55 && canon > 10) short.push(`${a}-${b} ${l.toFixed(0)}/${canon}`);
    }
    if (short.length) notes.push(`${name}: foreshortened ${short.join(', ')}`);
    if (/NaN|Infinity/.test(renderPoseSvg(n))) problems.push(`${name}: renders NaN/Infinity`);
  }
  for (const k of ['start', 'end', 'mid']) {
    const p = poses[k];
    if (p && poses.start && (p.view !== poses.start.view || (p.facing ?? 'right') !== (poses.start.facing ?? 'right'))) {
      problems.push(`animation keyframe "${k}" must share view and facing with "start"`);
    }
  }

  console.log(`\n${id}: ${Object.keys(poses).length} poses`);
  for (const n of notes) console.log(`  note  ${n}`);
  for (const p of problems) console.log(`  ERROR ${p}`);
  if (problems.length) {
    failed = true;
    continue;
  }
  if (dry) continue;
  const dir = join(ROOT, 'data', 'poses', id);
  mkdirSync(dir, { recursive: true });
  for (const [name, pose] of Object.entries(poses)) writeFileSync(join(dir, `${name}.json`), formatPose(pose));
  console.log(`  wrote data/poses/${id}/ (${Object.keys(poses).join(', ')})`);
}
process.exit(failed ? 1 : 0);
