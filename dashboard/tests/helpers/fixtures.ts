import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ManifestSchema } from '@/service/schema/manifest';
import { FindingsSchema } from '@/service/schema/findings';
import { ExperimentsSchema, FormatErrorsFileSchema } from '@/service/schema/experiments';
import { RunsSchema } from '@/service/schema/runs';
import type { CaseDetailInput } from '@/service/api/data';
import { CaseDetailSchema, CaseIndexSchema } from '@/service/schema/cases';
import { ConfusionSchema } from '@/service/schema/confusion';
import { GuideSchema } from '@/service/schema/guide';
import { TrainingExamplesSchema } from '@/service/schema/examples';
import { ResourcesSchema } from '@/service/schema/resources';
import { TrainingSchema } from '@/service/schema/training';

/** The dashboard folder: Vitest runs from it. */
export const DASHBOARD = process.cwd();

export type Variant = 'a' | 'b';

/** Where the two synthetic exports are, written by `python -m tests.dashboard.fixture`. */
export const fixtureRoot = (variant: Variant) => resolve(DASHBOARD, 'tests/fixtures', variant);

/** One file of a synthetic export, parsed but not yet checked: pass it through its schema to read fields. */
export const readFixture = (variant: Variant, file: string): unknown =>
  JSON.parse(readFileSync(resolve(fixtureRoot(variant), file), 'utf8'));

/** The files the built sections read, each through its schema, as the api layer hands them out. */
export const fixtureData = (variant: Variant) => ({
  manifest: ManifestSchema.parse(readFixture(variant, 'manifest.json')),
  findings: FindingsSchema.parse(readFixture(variant, 'findings.json')),
  experiments: ExperimentsSchema.parse(readFixture(variant, 'experiments.json')),
  formatErrors: FormatErrorsFileSchema.parse(readFixture(variant, 'format_errors.json')),
  runs: RunsSchema.parse(readFixture(variant, 'runs.json')),
  caseIndex: CaseIndexSchema.parse(readFixture(variant, 'cases/index.json')),
  confusion: ConfusionSchema.parse(readFixture(variant, 'confusion.json')),
  guide: GuideSchema.parse(readFixture(variant, 'guide.json')),
  trainingExamples: TrainingExamplesSchema.parse(readFixture(variant, 'training-examples.json')),
  training: TrainingSchema.parse(readFixture(variant, 'training.json')),
  resources: ResourcesSchema.parse(readFixture(variant, 'resources.json'))
});

/** One item's detail file of a synthetic export, read when the page asks for it. */
export const fixtureDetail = (variant: Variant, input: CaseDetailInput) =>
  CaseDetailSchema.parse(readFixture(variant, `cases/${input.split}/${input.item}.json`));
export type FixtureData = ReturnType<typeof fixtureData>;

/**
 * The item the scoring opens on for a comparison at a seed when the address names none: the first
 * regressed item, then improved, both wrong, both right (spec 4.7 lists regressed items first).
 */
export const firstCaseOf = (data: FixtureData, comparison: string, seed: number | null) =>
  (['regressed', 'improved', 'both_wrong', 'both_right'] as const).flatMap(status =>
    data.caseIndex.items.filter(item =>
      item.comparisons.some(row => row.comparison === comparison && row.seed === seed && row.status === status)
    )
  )[0];

/**
 * Every file a `data-ref` on the page can point into, by its name in the export: the served (maybe
 * edited) files, and the others as written.
 */
export const documentsOf = (variant: Variant, data: FixtureData): Record<string, unknown> => ({
  'resources.json': readFixture(variant, 'resources.json'),
  'training.json': data.training,
  'cases/index.json': data.caseIndex,
  'confusion.json': data.confusion,
  'manifest.json': data.manifest,
  'findings.json': data.findings,
  'experiments.json': data.experiments,
  'format_errors.json': data.formatErrors,
  'runs.json': data.runs,
  'guide.json': data.guide,
  'training-examples.json': data.trainingExamples
});
