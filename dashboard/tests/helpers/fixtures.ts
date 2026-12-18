import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** The dashboard folder: Vitest runs from it. */
export const DASHBOARD = process.cwd();

/** Where the two synthetic exports are, written by `python -m tests.dashboard.fixture`. */
export const fixtureRoot = (variant: 'a' | 'b') => resolve(DASHBOARD, 'tests/fixtures', variant);

/** One file of a synthetic export, parsed. */
export const readFixture = (variant: 'a' | 'b', file: string) =>
  JSON.parse(readFileSync(resolve(fixtureRoot(variant), file), 'utf8'));
