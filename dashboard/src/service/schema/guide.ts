import { z } from 'zod';
import { ActionSchema } from '@/service/schema/common';
import { TrainingExampleSchema } from '@/service/schema/examples';

export const TeachingSchema = z.object({ example: TrainingExampleSchema, note: z.string() }).strict();

export const VersionSchema = z.object({ seed: z.number().int(), name: z.string(), run: z.string() }).strict();

export const ShortcutSchema = z.object({ item_id: z.string(), label: z.string() }).strict();

export const ActionExampleSchema = z.object({ action: ActionSchema, item_id: z.string() }).strict();

/**
 * The guide's training item and note, the fine-tuned versions' names, the scoring shortcuts and one
 * training item per action. The test item, comparison and preselected version are the case index's
 * `showcase.featured`.
 */
export const GuideSchema = z
  .object({
    teaching: TeachingSchema,
    versions: VersionSchema.array(),
    shortcuts: ShortcutSchema.array(),
    examples: ActionExampleSchema.array()
  })
  .strict();
