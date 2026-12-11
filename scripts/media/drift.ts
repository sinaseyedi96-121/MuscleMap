/**
 * Prints how far planted joints (feet, hands) move away from their keyframe positions during the
 * animation, so closed chains (push-up, plank, squats with fixed hands) can be checked.
 *   npx tsx scripts/media/drift.ts push-up wristR ankleR toeR
 */
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chooseRoot, normalizePose, poseAtProgress } from '../../src/lib/pose';
import type { PoseJoint } from '../../src/schema/constants';
import { PoseSchema } from '../../src/schema/pose';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const [id, ...joints] = process.argv.slice(2);
const load = (n: string) => {
  const f = join(ROOT, 'data', 'poses', id, `${n}.json`);
  return existsSync(f) ? normalizePose(PoseSchema.parse(JSON.parse(readFileSync(f, 'utf8')))) : undefined;
};
const start = load('start')!;
const end = load('end')!;
const mid = load('mid');
console.log(`${id}: root ${chooseRoot(start, end)}${mid ? ` (mid: ${chooseRoot(start, mid)} / ${chooseRoot(mid, end)})` : ''}`);
for (const j of joints as PoseJoint[]) {
  const row: string[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const p = poseAtProgress({ start, end, mid }, t).joints[j];
    row.push(`${t.toFixed(2)}:(${p[0].toFixed(1)},${p[1].toFixed(1)})`);
  }
  console.log(`  ${j.padEnd(8)} ${row.join(' ')}`);
}
