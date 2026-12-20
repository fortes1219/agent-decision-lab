import { z } from 'zod';
import { CallSchema } from '@/service/schema/cases';
import { ActionSchema } from '@/service/schema/common';

export const TrainingExampleSchema = z
  .object({
    item_id: z.string(),
    prompt: z.string(),
    gold: CallSchema.array()
  })
  .strict();

/** Every training item. `action_counts` counts calls; `item_counts` counts the items holding each action. */
export const TrainingExamplesSchema = z
  .object({
    split: z.literal('train'),
    dataset_sha256: z.string(),
    count: z.number().int(),
    action_counts: z.record(ActionSchema, z.number().int()),
    item_counts: z.record(ActionSchema, z.number().int()),
    multi_action: z.number().int(),
    items: TrainingExampleSchema.array()
  })
  .strict();
