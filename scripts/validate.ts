/**
 * Validates all content in data/ (see scripts/lib/checks.ts for the rules).
 *
 *   npm run validate                                  # full check, used by the build and CI
 *   npm run validate:partial                          # work in progress: missing items are warnings
 *   npm run validate:partial -- --only=poses,photos   # report only some areas
 *   npm run validate -- --quiet                       # errors only
 *
 * Areas: muscles, exercises, anatomy, poses, photos. Exit code 1 when there is any error.
 */
import { AREAS, formatIssue, runChecks, type Area } from './lib/checks';

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const value = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];

const onlyArg = value('only');
const only = onlyArg?.split(',').map((s) => s.trim()) as Area[] | undefined;
const unknown = only?.filter((a) => !AREAS.includes(a));
if (unknown?.length) {
  console.error(`Unknown area(s): ${unknown.join(', ')}. Use: ${AREAS.join(', ')}`);
  process.exit(2);
}

const partial = flag('partial');
const { issues, counts } = runChecks({ partial, only });
const errors = issues.filter((i) => i.level === 'error');
const warnings = issues.filter((i) => i.level === 'warning');

console.log(`MuscleMap data check (${partial ? 'partial' : 'full'}${only ? `, only ${only.join(', ')}` : ''})`);
console.log(
  `  ${counts.muscles} muscles, ${counts.exercises} exercises, ${counts.poses} poses, ${counts.anatomy} anatomy SVGs, ${counts.photos} photos`,
);
if (warnings.length && !flag('quiet')) {
  console.log(`\nWarnings (${warnings.length}):`);
  for (const w of warnings) console.log(`  ${formatIssue(w)}`);
}
if (errors.length) {
  console.log(`\nErrors (${errors.length}):`);
  for (const e of errors) console.log(`  ${formatIssue(e)}`);
  console.log(`\nFAILED: ${errors.length} error(s)`);
  process.exit(1);
}
console.log(`\nOK: no errors${warnings.length ? ` (${warnings.length} warning(s))` : ''}`);
