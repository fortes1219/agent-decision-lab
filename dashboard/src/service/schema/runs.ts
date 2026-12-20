import { z } from 'zod';
import { ScalarSchema, SplitSchema } from '@/service/schema/common';

/** Whether a person checked a split's items and labels: nobody yet, or the project's author alone. */
export const HumanReviewSchema = z.enum(['not_reviewed', 'author_reviewed']);
export type HumanReview = z.infer<typeof HumanReviewSchema>;

export const RunRecordSchema = z
  .object({
    run: z.string(),
    kind: z.enum(['train', 'inference']),
    split: SplitSchema.nullable(),
    seed: z.number().int().nullable(),
    training_run: z.string().nullable(),
    fields: z.record(z.string(), ScalarSchema),
    not_recorded: z.string().array()
  })
  .strict();

export const DatasetInfoSchema = z
  .object({
    split: SplitSchema,
    file: z.string(),
    count: z.number().int(),
    sha256: z.string(),
    sources: z.string().array(),
    groups: z.number().int(),
    generation: z.string(),
    labeling: z.string(),
    human_review: HumanReviewSchema,
    exact_duplicates_across_splits: z.number().int(),
    template_overlap: z.literal('not_checked'),
    semantic_similarity: z.literal('not_checked')
  })
  .strict();

export const ReproduceSchema = z
  .object({
    title: z.string(),
    needs: z.string(),
    commands: z.string().array()
  })
  .strict();

/** `runs.json`: every run's settings, the datasets and the commands that reproduce the results. */
export const RunsSchema = z
  .object({
    system_prompt: z.string(),
    prompt_file: z.string(),
    runs: RunRecordSchema.array(),
    datasets: DatasetInfoSchema.array(),
    reproduce: ReproduceSchema.array()
  })
  .strict();
