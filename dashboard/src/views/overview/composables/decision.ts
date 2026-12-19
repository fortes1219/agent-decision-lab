import type { z } from 'zod';
import type { Call, CaseDetail, Experiments, IndexItem, ItemComparison, RunDetail } from '@/service/api/data';
import { DocTypeSchema, MarketFieldSchema, MissingInfoSchema, type Kind } from '@/service/schema/common';
import {
  ACTION_ARGUMENTS,
  ACTION_SENTENCES,
  CALL_JOINER,
  DOC_TYPE_LABELS,
  EXACT_VERDICTS,
  FORMAT_FAILURES,
  KIND_TITLES,
  MARKET_FIELD_LABELS,
  MISSING_ASK_LABELS,
  MISSING_TITLE_LABELS,
  STATUS_SENTENCES,
  STATUS_STYLES,
  VALIDITY_SENTENCES
} from '../constants';

/** A value's name from a table keyed by a schema's values; a value the table does not know shows as it is. */
function labelOf<K extends string>(schema: z.ZodType<K>, labels: Record<K, string>, value: string | null): string {
  const parsed = schema.safeParse(value);
  return parsed.success ? labels[parsed.data] : String(value ?? '');
}

const missingOf = (calls: Call[]) => calls.flatMap(call => call.missing ?? []);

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

/** The first check an output failed, if any: the scorer then counts it as no calls. */
const FORMAT_CHECKS = [
  ['syntax', (run: RunDetail) => !run.json_syntax_ok],
  ['schema', (run: RunDetail) => !run.schema_ok]
] as const;
const formatFailureOf = (run: RunDetail) => FORMAT_CHECKS.find(([, failed]) => failed(run))?.[0];

/** What one run decided, read from the item's detail once it is loaded. */
function runViewOf(run: RunDetail) {
  const failure = formatFailureOf(run);
  return {
    output: run.output,
    failure: failure && FORMAT_FAILURES[failure],
    sentence: failure ? undefined : sentencesOf(run.normalized),
    calls: failure ? [] : run.normalized.map(call => writtenCallOf(call, wrongFieldsOf(run, call)))
  };
}

const gridRowOf = (experiments: Experiments, experimentId: string, cellId: string) =>
  experiments.grid.experiment === experimentId
    ? experiments.grid.rows.find(row => row.cells.includes(cellId))
    : undefined;

const cellLabelOf = (experiments: Experiments, experimentId: string, cellId: string) =>
  experiments.experiments.find(experiment => experiment.id === experimentId)?.cells.find(cell => cell.id === cellId)
    ?.label ?? cellId;

/** A cell's names as the 2×2 grid gives them: the model's row and the setting's column. */
export function cellNameOf(experiments: Experiments, experimentId: string, cellId: string) {
  const row = gridRowOf(experiments, experimentId, cellId);
  return row
    ? { id: cellId, model: row.label, setting: experiments.grid.columns[row.cells.indexOf(cellId)] }
    : { id: cellId, model: cellLabelOf(experiments, experimentId, cellId), setting: undefined };
}
export type CellName = ReturnType<typeof cellNameOf>;

/** The item's row for a comparison at a seed: its two runs and its status. */
export const rowOf = (item: IndexItem, comparison: string, seed: number | null) =>
  item.comparisons.find(row => row.comparison === comparison && row.seed === seed);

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

/** The first screen's title for this item; a clarify item names what was left out once the gold is read. */
const titleOf = (kind: Kind, gold: Call[]) =>
  KIND_TITLES[kind](missingOf(gold).map(missing => labelOf(MissingInfoSchema, MISSING_TITLE_LABELS, missing)));

function pairOf(experiments: Experiments, row: ItemComparison, item: IndexItem, detail?: CaseDetail) {
  const comparison = experiments.comparisons.find(candidate => candidate.id === row.comparison);
  if (!comparison) {
    return undefined;
  }
  const nameOf = (cell: string) => cellNameOf(experiments, comparison.experiment, cell);
  const baseline = sideOf(nameOf(comparison.baseline), row.baseline_run, item, detail);
  const candidate = sideOf(nameOf(comparison.candidate), row.candidate_run, item, detail);
  return baseline && candidate ? { baseline, candidate } : undefined;
}

/** What only the detail tells: the question, the gold answer, and a clarify title's missing information. */
const readOf = (item: IndexItem, detail?: CaseDetail) => ({
  title: titleOf(item.kind, detail?.gold ?? []),
  prompt: detail?.prompt,
  gold: detail && { sentence: sentencesOf(detail.gold), calls: detail.gold.map(call => writtenCallOf(call)) }
});

/** Which sides' outputs did not pass the schema, in one sentence. */
function validityOf(sides: DecisionSide[]) {
  const invalid = sides.filter(side => !side.valid);
  return invalid.length ? invalid.map(side => VALIDITY_SENTENCES.invalid(side.id)).join('') : VALIDITY_SENTENCES.all;
}

/**
 * One item's two decisions for a comparison at a seed: the question, the gold answer, each side's
 * decision and verdict, and the pair's outcome. Verdicts come from the index at once; what each side
 * decided comes from the detail, so it is absent until that item's detail is loaded.
 */
export function decisionOf(
  experiments: Experiments,
  comparison: string,
  item: IndexItem,
  seed: number | null,
  detail?: CaseDetail
) {
  const row = rowOf(item, comparison, seed);
  if (!row) {
    return undefined;
  }
  const pair = pairOf(experiments, row, item, detail);
  if (!pair) {
    return undefined;
  }
  const sides = [pair.baseline, pair.candidate];
  return {
    itemId: item.item_id,
    split: item.split,
    seed,
    summary: item.summary,
    ...readOf(item, detail),
    sides,
    status: row.status,
    style: STATUS_STYLES[row.status],
    outcome: STATUS_SENTENCES[row.status](pair.baseline.model, pair.candidate.model),
    validity: validityOf(sides)
  };
}
export type Decision = NonNullable<ReturnType<typeof decisionOf>>;
