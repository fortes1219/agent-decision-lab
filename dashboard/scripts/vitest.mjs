// Starts Vitest from the working directory's real path. On Windows a terminal can report the drive
// letter in lower case (d:\...); Vitest then loads itself twice, once per spelling, and every test
// file fails with "Vitest failed to find the runner". Both the directory and Vitest's own entry
// are given in their real spelling.
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { join } from 'node:path';

const cwd = realpathSync.native(process.cwd());
const vitest = realpathSync.native(join(cwd, 'node_modules/vitest/vitest.mjs'));
const result = spawnSync(process.execPath, [vitest, ...process.argv.slice(2)], { cwd, stdio: 'inherit' });
process.exit(result.status ?? 1);
