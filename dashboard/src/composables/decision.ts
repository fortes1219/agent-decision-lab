import type { z } from 'zod';
import {
  ACTION_ARGUMENTS,
  ACTION_SENTENCES,
  CALL_JOINER,
  DOC_TYPE_LABELS,
  EXACT_VERDICTS,
  FORMAT_FAILURES,
  MARKET_FIELD_LABELS,
  MISSING_ASK_LABELS
} from '@/constants';
import type {
  Call,
  CaseDetail,
  CaseIndex,
  Experiments,
  IndexItem,
  ItemComparison,
  RunDetail
} from '@/service/api/data';
import { DocTypeSchema, MarketFieldSchema, MissingInfoSchema } from '@/service/schema/common';

/**
 * How the page reads one run's decision on one item, shared by the first screen and the scoring:
 * the call in plain words and written as a function, the side's names and its verdict.
 */

/** A value's name from a table keyed by a schema's values; a value the table does not know shows as it is. */
export function labelOf<K extends string>(schema: z.ZodType<K>, labels: Record<K, string>, value: string | null) {
  const parsed = schema.safeParse(value);
  return parsed.success ? labels[parsed.data] : String(value ?? '');
}

/** One call in plain words, such as "先追問使用者指的是哪家公司". */
function sentenceOf(call: Call): string {
  return ACTION_SENTENCES[call.action]({
    company: call.company ?? '',
    field: labelOf(MarketFieldSchema, MARKET_FIELD_LABELS, call.field),
    doc: labelOf(DocTypeSchema, DOC_TYPE_LABELS, call.doc_type),
    asks: (call.missing ?? []).map(missing => labelOf(MissingInfoSchema, MISSING_ASK_LABELS, missing)).join('、')
  });
}

/** Every call of a decision in plain words, in order; several calls are all named. */
export const sentencesOf = (calls: Call[]) => calls.map(sentenceOf).join(CALL_JOINER);

/** The fields of a predicted call that differ from the gold call it was paired with. */
const wrongFieldsOf = (run: RunDetail, call: Call) =>
  run.pairs.find(pair => JSON.stringify(pair.prediction) === JSON.stringify(call))?.different_fields ?? [];

/** A call written as a function, such as `clarify(missing=["company"])`, each argument marked when wrong. */
export const writtenCallOf = (call: Call, wrong: readonly string[] = []) => ({
  action: call.action,
  args: ACTION_ARGUMENTS[call.action].map(name => ({
    name,
    value: JSON.stringify(call[name]),
    wrong: wrong.includes(name)
  }))
});
export type WrittenCall = ReturnType<typeof writtenCallOf>;

/** A run's normalized calls written out, each argument that differs from the gold marked. */
export const writtenCallsOf = (run: RunDetail) =>
  run.normalized.map(call => writtenCallOf(call, wrongFieldsOf(run, call)));

/** The first check an output failed, if any: the scorer then counts it as no calls. */
const FORMAT_CHECKS = [
  ['syntax', (run: RunDetail) => !run.json_syntax_ok],
  ['schema', (run: RunDetail) => !run.schema_ok]
] as const;
const formatFailureOf = (run: RunDetail) => FORMAT_CHECKS.find(([, failed]) => failed(run))?.[0];

/** What one run decided, read from the item's detail once it is loaded. */
export function runViewOf(run: RunDetail) {
  const failure = formatFailureOf(run);
  return {
    output: run.output,
    failure: failure && FORMAT_FAILURES[failure],
    sentence: failure ? undefined : sentencesOf(run.normalized),
    calls: failure ? [] : writtenCallsOf(run)
  };
}

const gridRowOf = (experiments: Experiments, experimentId: string, cellId: string) =>
  experiments.grid.experiment === experimentId
    ? experiments.grid.rows.find(row => row.cells.includes(cellId))
    : undefined;

const cellOf = (experiments: Experiments, experimentId: string, cellId: string) =>
  experiments.experiments.find(experiment => experiment.id === experimentId)?.cells.find(cell => cell.id === cellId);

/** A cell's label and plain name; a cell the export lacks is named by its id. */
const labelsOf = (cellId: string, cell: ReturnType<typeof cellOf>) =>
  cell ? { label: cell.label, plain: cell.plain_label } : { label: cellId, plain: cellId };

/**
 * A cell's names: the model's row and the setting's column as the 2×2 grid gives them, else the
 * cell's label; and its plain name for the plain-language screens.
 */
export function cellNameOf(experiments: Experiments, experimentId: string, cellId: string) {
  const row = gridRowOf(experiments, experimentId, cellId);
  const { label, plain } = labelsOf(cellId, cellOf(experiments, experimentId, cellId));
  return row
    ? { id: cellId, plain, model: row.label, setting: experiments.grid.columns[row.cells.indexOf(cellId)] }
    : { id: cellId, plain, model: label, setting: undefined };
}
export type CellName = ReturnType<typeof cellNameOf>;

/** The item's row for a comparison at a seed: its two runs and its status. */
export const rowOf = (item: IndexItem, comparison: string, seed: number | null) =>
  item.comparisons.find(row => row.comparison === comparison && row.seed === seed);

/** The items a comparison holds at a seed, each with its row; the comparison fixes the split. */
export const rowsAt = (index: CaseIndex, comparison: string, seed: number | null) =>
  index.items.flatMap(item => {
    const row = rowOf(item, comparison, seed);
    return row ? [{ item, row }] : [];
  });

/** A switcher option: the item id and its summary. */
const optionOf = (item: IndexItem) => ({ label: `${item.item_id} · ${item.summary}`, value: item.item_id });

/** The item switcher's groups, each headed by its label; empty groups are left out. */
export const switcherGroupsOf = (groups: { label: string; items: IndexItem[] }[]) =>
  groups
    .filter(group => group.items.length)
    .map(group => [{ type: 'label' as const, label: group.label }, ...group.items.map(optionOf)]);

/** The seeds a comparison was run at, in the order the index lists them. */
export const seedsOf = (index: CaseIndex, comparison: string) => [
  ...new Set(
    index.items.flatMap(item => item.comparisons.filter(row => row.comparison === comparison).map(row => row.seed))
  )
];

function sideOf(name: CellName, runId: string, item: IndexItem, detail?: CaseDetail) {
  const outcome = item.runs[runId];
  const run = detail?.runs[runId];
  return (
    outcome && {
      ...name,
      run: runId,
      exact: outcome.exact,
      valid: outcome.valid,
      verdict: EXACT_VERDICTS[outcome.exact ? 'true' : 'false'],
      detail: run && runViewOf(run)
    }
  );
}
export type DecisionSide = NonNullable<ReturnType<typeof sideOf>>;

/** Both sides of an item's row: names from the 2×2 grid, verdicts from the index, decisions from the detail. */
export function pairOf(experiments: Experiments, row: ItemComparison, item: IndexItem, detail?: CaseDetail) {
  const comparison = experiments.comparisons.find(candidate => candidate.id === row.comparison);
  if (!comparison) {
    return undefined;
  }
  const nameOf = (cell: string) => cellNameOf(experiments, comparison.experiment, cell);
  const baseline = sideOf(nameOf(comparison.baseline), row.baseline_run, item, detail);
  const candidate = sideOf(nameOf(comparison.candidate), row.candidate_run, item, detail);
  return baseline && candidate ? { comparison, baseline, candidate } : undefined;
}
