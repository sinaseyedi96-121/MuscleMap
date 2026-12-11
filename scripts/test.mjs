/**
 * `npm test`: runs Vitest.
 *
 * On Windows a terminal can start in "c:\..." instead of "C:\...". Vitest then loads its runner twice and every
 * test file fails with "Cannot read properties of undefined (reading 'config')". So this starts Vitest from the
 * same folder spelled with a capital drive letter. Elsewhere it changes nothing.
 */
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const cwd = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const cli = join(cwd, 'node_modules', 'vitest', 'vitest.mjs');
const { status, error } = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], { cwd, stdio: 'inherit' });
if (error) throw error;
process.exit(status ?? 1);
