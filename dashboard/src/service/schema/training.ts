import { z } from 'zod';
import { CountSchema, SplitSchema } from '@/service/schema/common';

export const PointSchema = z.object({ step: z.number().int(), value: z.number() }).strict();

export const TrainingRunSchema = z
  .object({
    run: z.string(),
    seed: z.number().int(),
    loss: PointSchema.array(),
    eval_loss: PointSchema.array(),
    grad_norm: PointSchema.array(),
    learning_rate: PointSchema.array(),
    best_step: z.number().int(),
    best_eval_loss: z.number(),
    global_step: z.number().int(),
    train_examples: z.number().int(),
    validation_examples: z.number().int(),
    validation_splits: SplitSchema.array(),
    validation_sha256: z.string().array(),
    max_length: z.number().int(),
    max_length_cap: z.number().int(),
    longest_example: CountSchema,
    truncated_examples: z.number().int(),
    nan_steps: z.number().int(),
    grad_norm_peak: PointSchema
  })
  .strict();

/** `training.json`: loss curves and checkpoint choice, one tab per training version. */
export const TrainingSchema = z
  .object({
    tabs: z
      .object({
        id: z.string(),
        label: z.string(),
        runs: TrainingRunSchema.array()
      })
      .strict()
      .array()
  })
  .strict();
