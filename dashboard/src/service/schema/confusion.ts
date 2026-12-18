import { z } from 'zod';
import { MatrixColumnSchema, MatrixRowSchema, SplitSchema } from '@/service/schema/common';

export const MatrixCellSchema = z
  .object({
    key: z.string(),
    row: MatrixRowSchema,
    column: MatrixColumnSchema,
    decisions: z.number().int(),
    items: z.string().array()
  })
  .strict();

export const MatrixSchema = z
  .object({
    run: z.string(),
    split: SplitSchema,
    seed: z.number().int().nullable(),
    cells: MatrixCellSchema.array(),
    argument_mismatches: z.record(z.string(), z.number().int())
  })
  .strict();

/** `confusion.json`: one decision matrix per run, and the two runs shown first. */
export const ConfusionSchema = z
  .object({
    default_left: z.string(),
    default_right: z.string(),
    matrices: MatrixSchema.array()
  })
  .strict();
