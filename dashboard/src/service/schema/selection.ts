import { z } from 'zod';
import { ActionSchema, MetricSchema, SplitSchema, StatusSchema } from '@/service/schema/common';

/** The longest search text the address keeps. */
const MAX_SEARCH = 200;

/**
 * The page's selection as the address keeps it. Only public identifiers: a comparison, a metric, a
 * split, a seed, a status, a subset and an item id. `seed=all` with `status=regressed` means the items
 * every seed got worse on. The training examples add a training item, an action to filter by, the
 * search text, the page and the test item being compared, by its index key (spec 4.10). Each key is
 * read on its own, so one bad value does not throw away the others.
 */
export const SelectionSchema = z
  .object({
    cmp: z.string().regex(/^[\w-]+\.\.[\w-]+$/),
    metric: MetricSchema,
    split: SplitSchema,
    seed: z.union([z.literal('all'), z.string().regex(/^\d+$/).transform(Number)]),
    status: StatusSchema,
    subset: z.string().regex(/^[\w-]+$/),
    item: z.string().regex(/^[\w-]+$/),
    example: z.string().regex(/^[\w-]+$/),
    category: ActionSchema,
    q: z.string().max(MAX_SEARCH),
    page: z
      .string()
      .regex(/^[1-9]\d*$/)
      .transform(Number),
    against: z.string().regex(/^[\w-]+@\w+\/[\w-]+$/)
  })
  .partial();
export type Selection = z.output<typeof SelectionSchema>;
export type SelectionKey = keyof Selection;

export const SELECTION_KEYS = SelectionSchema.keyof().options;
