import { z } from 'zod';
import {
  ActionSchema,
  CountSchema,
  DirectionSchema,
  MetricSchema,
  NumSchema,
  ScalarSchema,
  SourceSchema,
  SplitSchema,
  VerdictSchema
} from '@/service/schema/common';

export const RunValueSchema = z
  .object({
    run: z.string(),
    seed: z.number().int().nullable(),
    value: NumSchema,
    denominator: CountSchema,
    source: SourceSchema
  })
  .strict();

export const CellMetricSchema = z
  .object({
    mean: NumSchema,
    std: NumSchema,
    runs: RunValueSchema.array()
  })
  .strict();

export const PerClassSchema = z
  .object({
    key: z.string(),
    run: z.string(),
    action: ActionSchema,
    precision: z.number(),
    recall: z.number(),
    f1: z.number(),
    support: z.number().int()
  })
  .strict();

/** Item counts behind a run's rates, counted item by item by the exporter. */
export const RunCountsSchema = z
  .object({
    run: z.string(),
    total: z.number().int(),
    exact: z.number().int(),
    valid: z.number().int(),
    valid_not_exact: z.number().int()
  })
  .strict();

export const CellSchema = z
  .object({
    id: z.string(),
    label: z.string(),
    /** The name the plain-language screens use: no LoRA, group letter, run ID or seed. */
    plain_label: z.string(),
    runs: z.string().array(),
    metrics: z.record(MetricSchema, CellMetricSchema),
    per_class: PerClassSchema.array(),
    counts: RunCountsSchema.array()
  })
  .strict();

export const SeedCountsSchema = z
  .object({
    seed: z.number().int().nullable(),
    baseline_run: z.string(),
    candidate_run: z.string(),
    regressed: z.number().int(),
    improved: z.number().int(),
    both_right: z.number().int(),
    both_wrong: z.number().int()
  })
  .strict();

/** How many items got the very same raw output from both runs. */
export const AgreementSchema = z
  .object({
    baseline_run: z.string(),
    candidate_run: z.string(),
    same: z.number().int(),
    count: z.number().int()
  })
  .strict();

export const ComparisonMetricSchema = z
  .object({
    metric: MetricSchema,
    observed_diff: NumSchema,
    bootstrap_mean_diff: NumSchema,
    low: NumSchema,
    high: NumSchema,
    valid_resamples: z.number().int(),
    verdict: VerdictSchema,
    source: SourceSchema
  })
  .strict();

export const ComparisonSchema = z
  .object({
    id: z.string(),
    experiment: z.string(),
    baseline: z.string(),
    candidate: z.string(),
    split: SplitSchema,
    count: z.number().int(),
    resamples: z.number().int(),
    bootstrap_seed: z.number().int(),
    metrics: ComparisonMetricSchema.array(),
    counts: SeedCountsSchema.array(),
    raw_output_agreement: AgreementSchema.array()
  })
  .strict();

export const ExperimentSchema = z
  .object({
    id: z.string(),
    split: SplitSchema,
    count: z.number().int(),
    config: z.string(),
    cells: CellSchema.array(),
    comparisons: z.string().array()
  })
  .strict();

export const GridSchema = z
  .object({
    experiment: z.string(),
    columns: z.string().array(),
    rows: z.object({ label: z.string(), cells: z.string().array() }).strict().array(),
    comparisons: z.string().array()
  })
  .strict();

export const ConfigChangeSchema = z
  .object({
    field: z.string(),
    baseline: ScalarSchema,
    candidate: ScalarSchema
  })
  .strict();

export const AblationSchema = z
  .object({
    comparison: z.string(),
    title: z.string(),
    question: z.string(),
    notes: z.string().array(),
    changes: ConfigChangeSchema.array()
  })
  .strict();

/** `experiments.json`: every cell, comparison and ablation the grid and the ablation table show. */
export const ExperimentsSchema = z
  .object({
    metric_directions: z.record(MetricSchema, DirectionSchema),
    experiments: ExperimentSchema.array(),
    comparisons: ComparisonSchema.array(),
    primary: z.object({ comparison: z.string(), metric: MetricSchema }).strict(),
    grid: GridSchema,
    ablations: AblationSchema.array(),
    not_run: z.string().array()
  })
  .strict();

export const FormatErrorsSchema = z
  .object({
    run: z.string(),
    count: z.number().int(),
    json_syntax_ok: z.number().int(),
    schema_ok: z.number().int(),
    unparseable: z.number().int(),
    parseable_not_schema: z.number().int(),
    truncated: CountSchema
  })
  .strict();

/** `format_errors.json`: per run, how many outputs were not JSON or did not match the schema. */
export const FormatErrorsFileSchema = z.object({ runs: FormatErrorsSchema.array() }).strict();
