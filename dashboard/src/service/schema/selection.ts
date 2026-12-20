import { z } from 'zod';
import {
  ActionSchema,
  ErrorTagSchema,
  KindSchema,
  MatrixColumnSchema,
  MatrixRowSchema,
  MetricSchema,
  SplitSchema,
  StatusSchema
} from '@/service/schema/common';

/** The longest search text the address keeps. */
const MAX_SEARCH = 200;

const RunIdSchema = z.string().regex(/^[\w-]+$/);

/** How the address writes a matrix cell: its run, gold row and predicted column, joined by this. */
export const CELL_JOINER = '~';

/** A decision-matrix cell as the address writes it, `run~row~column`, read into its three parts. */
const MatrixCellSchema = z
  .string()
  .transform(text => text.split(CELL_JOINER))
  .pipe(z.tuple([RunIdSchema, MatrixRowSchema, MatrixColumnSchema]))
  .transform(([run, row, column]) => ({ run, row, column }));
export type MatrixCellSelection = z.output<typeof MatrixCellSchema>;

/** The address form of a matrix cell. */
export const cellText = (cell: MatrixCellSelection) => [cell.run, cell.row, cell.column].join(CELL_JOINER);

/** Which side of a pair got the item wrong, or whether the pair's answers changed at all (improved or regressed). */
export const OutcomeSchema = z.enum(['base_wrong', 'ft_wrong', 'changed']);
export type Outcome = z.infer<typeof OutcomeSchema>;

/**
 * The page's selection as the address keeps it. Only public identifiers: a comparison, a metric, a
 * split, a seed, a status, a subset and an item id. `seed=all` with `status=regressed` means the items
 * every seed got worse on; `status=all` drops the case list's default status. The training examples
 * add a training item, an action to filter by, the search text, the page and the test item being
 * compared, by its index key (spec 4.10). The decision matrices add the run on each side and the
 * cell picked; the cases add an error tag, a gold action and an item kind to filter by (spec 4.3,
 * 4.7) and which side got it wrong. Each key is read on its own, so one bad value does not throw away the others.
 */
export const SelectionSchema = z
  .object({
    cmp: z.string().regex(/^[\w-]+\.\.[\w-]+$/),
    metric: MetricSchema,
    split: SplitSchema,
    seed: z.union([z.literal('all'), z.string().regex(/^\d+$/).transform(Number)]),
    status: z.enum([...StatusSchema.options, 'all']),
    subset: z.string().regex(/^[\w-]+$/),
    item: z.string().regex(/^[\w-]+$/),
    example: z.string().regex(/^[\w-]+$/),
    category: ActionSchema,
    q: z.string().max(MAX_SEARCH),
    page: z
      .string()
      .regex(/^[1-9]\d*$/)
      .transform(Number),
    against: z.string().regex(/^[\w-]+@\w+\/[\w-]+$/),
    left: RunIdSchema,
    right: RunIdSchema,
    cell: MatrixCellSchema,
    tag: ErrorTagSchema,
    gold: ActionSchema,
    kind: KindSchema,
    outcome: OutcomeSchema
  })
  .partial();
export type Selection = z.output<typeof SelectionSchema>;
export type SelectionKey = keyof Selection;

export const SELECTION_KEYS = SelectionSchema.keyof().options;
