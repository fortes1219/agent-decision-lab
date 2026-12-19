import { z } from 'zod';

/**
 * Shapes shared by several exported files. Every schema here mirrors a model in
 * src/dashboard/contract.py; the schema tests check the exported files against them.
 */

/** Why a number is missing: never run, run but not kept, or no denominator. */
export const MissingReasonSchema = z.enum(['not_measured', 'not_recorded', 'not_applicable']);
export type MissingReason = z.infer<typeof MissingReasonSchema>;

export const AbsentSchema = z.object({ missing: MissingReasonSchema }).strict();
export type Absent = z.infer<typeof AbsentSchema>;

/** A measured number, or why there is none: never zero in its place. */
export const NumSchema = z.union([z.number(), AbsentSchema]);
export type Num = z.infer<typeof NumSchema>;

export const CountSchema = z.union([z.number().int(), AbsentSchema]);
export type Count = z.infer<typeof CountSchema>;

export const ScalarSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);
export type Scalar = z.infer<typeof ScalarSchema>;

export const SplitSchema = z.enum([
  'train',
  'validation',
  'test',
  'train_followup',
  'validation_followup',
  'test_followup'
]);
export type Split = z.infer<typeof SplitSchema>;

export const MetricSchema = z.enum([
  'tool_call_set_exact_match',
  'action_accuracy',
  'argument_exact_match',
  'macro_f1',
  'clarify_recall',
  'false_tool_call_rate',
  'json_validity'
]);
export type Metric = z.infer<typeof MetricSchema>;

export const DirectionSchema = z.enum(['higher', 'lower']);
export type Direction = z.infer<typeof DirectionSchema>;

export const VerdictSchema = z.enum(['improved', 'regressed', 'unconfirmed', 'not_applicable']);
export type Verdict = z.infer<typeof VerdictSchema>;

export const StatusSchema = z.enum(['regressed', 'improved', 'both_right', 'both_wrong']);
export type Status = z.infer<typeof StatusSchema>;

export const ErrorTagSchema = z.enum([
  'format',
  'clarify_timing',
  'action',
  'company',
  'other_params',
  'missed',
  'extra'
]);
export type ErrorTag = z.infer<typeof ErrorTagSchema>;

export const ActionSchema = z.enum(['market_data', 'retrieve', 'clarify', 'out_of_scope']);
export type Action = z.infer<typeof ActionSchema>;

/**
 * The values a decision's arguments may take (src/schemas.py). The exported calls keep them as text;
 * the page reads them through these only to name them, and shows an unknown value as it is.
 */
export const MarketFieldSchema = z.enum(['price', 'volume', 'change']);
export type MarketField = z.infer<typeof MarketFieldSchema>;
export const DocTypeSchema = z.enum(['financial_report', 'news', 'research']);
export type DocType = z.infer<typeof DocTypeSchema>;
export const MissingInfoSchema = z.enum(['company', 'time_range', 'metric']);
export type MissingInfo = z.infer<typeof MissingInfoSchema>;

/** The arguments each action takes, in the order a call is written. */
export const CallArgumentSchema = z.enum(['company', 'field', 'doc_type', 'missing']);
export type CallArgument = z.infer<typeof CallArgumentSchema>;

export const MatrixRowSchema = z.enum([...ActionSchema.options, 'extra']);
export type MatrixRow = z.infer<typeof MatrixRowSchema>;

export const MatrixColumnSchema = z.enum([...ActionSchema.options, 'missed', 'format_error']);
export type MatrixColumn = z.infer<typeof MatrixColumnSchema>;

export const KindSchema = z.enum(['single', 'multi', 'clarify', 'out_of_scope']);
export type Kind = z.infer<typeof KindSchema>;

export const PairRuleSchema = z.enum([
  'action_and_company',
  'action',
  'company',
  'position',
  'missed',
  'extra',
  'format_error'
]);
export type PairRule = z.infer<typeof PairRuleSchema>;

/** The agent behaviors a recorded trace demonstrates (src/agent/trace.py). */
export const BehaviorSchema = z.enum(['parallel', 'clarify_resume', 'retry', 'gave_up', 'retry_exhausted']);
export type Behavior = z.infer<typeof BehaviorSchema>;

export const EventTypeSchema = z.enum(['node', 'decision', 'tool_attempt', 'skip', 'pause', 'resume', 'end']);
export type EventType = z.infer<typeof EventTypeSchema>;

/** Where a number comes from: shown when a value is focused or clicked. */
export const SourceSchema = z
  .object({
    file: z.string(),
    field: z.string(),
    run: z.string().nullable()
  })
  .strict();
export type Source = z.infer<typeof SourceSchema>;

export const FileHashSchema = z.object({ path: z.string(), sha256: z.string() }).strict();
export type FileHash = z.infer<typeof FileHashSchema>;
