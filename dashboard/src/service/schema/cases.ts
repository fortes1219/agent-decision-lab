import { z } from 'zod';
import {
  ActionSchema,
  ErrorTagSchema,
  KindSchema,
  PairRuleSchema,
  SplitSchema,
  StatusSchema
} from '@/service/schema/common';

export const RunOutcomeSchema = z
  .object({
    exact: z.boolean(),
    asked: z.boolean(),
    valid: z.boolean(),
    false_call: z.boolean().nullable(),
    tags: ErrorTagSchema.array(),
    cells: z.string().array().array()
  })
  .strict();

export const ItemComparisonSchema = z
  .object({
    comparison: z.string(),
    seed: z.number().int().nullable(),
    baseline_run: z.string(),
    candidate_run: z.string(),
    status: StatusSchema
  })
  .strict();

export const IndexItemSchema = z
  .object({
    key: z.string(),
    split: SplitSchema,
    dataset_sha256: z.string(),
    item_id: z.string(),
    group_id: z.string(),
    kind: KindSchema,
    summary: z.string(),
    gold_actions: ActionSchema.array(),
    detail: z.string(),
    runs: z.record(z.string(), RunOutcomeSchema),
    comparisons: ItemComparisonSchema.array()
  })
  .strict();

export const SubsetSeedSchema = z
  .object({
    seed: z.number().int().nullable(),
    baseline_run: z.string(),
    candidate_run: z.string(),
    baseline_asked: z.number().int(),
    candidate_asked: z.number().int(),
    baseline_exact: z.number().int(),
    candidate_exact: z.number().int()
  })
  .strict();

export const SubsetSchema = z
  .object({
    id: z.string(),
    split: SplitSchema,
    group_id: z.string(),
    comparison: z.string(),
    items: z.string().array(),
    seeds: SubsetSeedSchema.array()
  })
  .strict();

export const CaseDefaultsSchema = z
  .object({
    comparison: z.string(),
    split: SplitSchema,
    seed: z.number().int(),
    status: StatusSchema
  })
  .strict();

export const ShowcaseItemSchema = z
  .object({
    seed: z.number().int(),
    item_id: z.string()
  })
  .strict();

/** The first screen's comparison, the item it opens on, and the regressed item shown below it. */
export const ShowcaseSchema = z
  .object({
    comparison: z.string(),
    split: SplitSchema,
    featured: ShowcaseItemSchema,
    regressed: ShowcaseItemSchema
  })
  .strict();

/** `cases/index.json`: one row per item; the list, filters and counts read only this file. */
export const CaseIndexSchema = z
  .object({
    defaults: CaseDefaultsSchema,
    showcase: ShowcaseSchema,
    items: IndexItemSchema.array(),
    subsets: SubsetSchema.array(),
    all_seeds_regressed: z.record(z.string(), z.string().array())
  })
  .strict();

export const CallSchema = z
  .object({
    action: ActionSchema,
    company: z.string().nullable(),
    field: z.string().nullable(),
    doc_type: z.string().nullable(),
    missing: z.string().array().nullable()
  })
  .strict();

export const PairDetailSchema = z
  .object({
    rule: PairRuleSchema,
    gold: CallSchema.nullable(),
    prediction: CallSchema.nullable(),
    different_fields: z.string().array()
  })
  .strict();

export const RunDetailSchema = z
  .object({
    output: z.string(),
    json_syntax_ok: z.boolean(),
    schema_ok: z.boolean(),
    normalized: CallSchema.array(),
    pairs: PairDetailSchema.array()
  })
  .strict();

/** Which item's detail to read: its split and id, as the index lists them. */
export const CaseDetailInputSchema = z.object({ split: SplitSchema, item: z.string().regex(/^[\w-]+$/) }).strict();

/** `cases/{split}/{item}.json`: one item with every run's raw output and pairing, read when opened. */
export const CaseDetailSchema = z
  .object({
    key: z.string(),
    split: SplitSchema,
    item_id: z.string(),
    group_id: z.string(),
    prompt: z.string(),
    gold: CallSchema.array(),
    runs: z.record(z.string(), RunDetailSchema)
  })
  .strict();
