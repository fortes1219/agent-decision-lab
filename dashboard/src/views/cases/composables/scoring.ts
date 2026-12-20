import { ACTION_LABELS, EXACT_VERDICTS, STATUS_STYLES } from '@/constants';
import {
  pairOf,
  rowOf,
  rowsAt,
  seedsOf,
  sentencesOf,
  switcherGroupsOf,
  writtenCallOf,
  writtenCallsOf,
  type DecisionSide,
  type WrittenCall
} from '@/composables/decision';
import type { Call, CaseDetail, CaseIndex, Experiments, IndexItem, PairDetail, RunDetail } from '@/service/api/data';
import { refOf } from '@/service/ref';
import type { Selection } from '@/service/schema/selection';
import {
  ANSWER_TEXT,
  CASE_STATUS_ORDER,
  CHECK_LABELS,
  CHECK_MARKS,
  CHECK_ORDER,
  SCORING_TEXT,
  type Check
} from '../constants';
import { answersOf, plainNameOf } from './answers';

type Entry = ReturnType<typeof rowsAt>[number];

/** Filters the address may carry; each passes every item when the address leaves it out. */
const FILTERS: ((entry: Entry, selection: Selection, index: CaseIndex) => boolean)[] = [
  (entry, selection) => selection.status === undefined || entry.row.status === selection.status,
  (entry, selection, index) =>
    selection.subset === undefined ||
    index.subsets.some(
      subset =>
        subset.id === selection.subset && subset.split === entry.item.split && subset.items.includes(entry.item.item_id)
    ),
  (entry, selection, index) =>
    selection.seed !== 'all' || (index.all_seeds_regressed[entry.row.comparison] ?? []).includes(entry.item.item_id)
];

/** The address's seed when the comparison has it, else the cases' default seed, else its first. */
const seedOf = (seeds: (number | null)[], wanted: Selection['seed'], fallback: number) =>
  seeds.find(seed => seed === wanted) ?? seeds.find(seed => seed === fallback) ?? seeds[0] ?? null;

const byStatus = (entries: Entry[]) =>
  CASE_STATUS_ORDER.flatMap(status => entries.filter(entry => entry.row.status === status));

/** The search's groups by status; an item shown outside the filters heads them in its own group. */
const groupsOf = (matching: Entry[], outsideItem?: IndexItem) =>
  switcherGroupsOf([
    { label: ANSWER_TEXT.notInFilter, items: outsideItem ? [outsideItem] : [] },
    ...CASE_STATUS_ORDER.map(status => ({
      label: STATUS_STYLES[status].label,
      items: matching.filter(entry => entry.row.status === status).map(entry => entry.item)
    }))
  ]);

/** The address's item, else the first that passes the filters; `outside` holds it when the filters leave it out. */
function shownOf(entries: Entry[], matching: Entry[], wanted?: string) {
  const itemId = wanted ?? matching[0]?.item.item_id;
  const item = entries.find(entry => entry.item.item_id === itemId)?.item;
  const outside = matching.some(entry => entry.item === item) ? undefined : item;
  return { itemId, item, outside };
}

/** The guide's item, when the comparison is the guide's and the item passes the filters. */
const guideItemOf = (index: CaseIndex, comparison: string, matching: Entry[]) =>
  comparison === index.showcase.comparison
    ? matching.find(entry => entry.item.item_id === index.showcase.featured.item_id)?.item.item_id
    : undefined;

/**
 * Which item the scoring shows (spec 4.7): the address's comparison and seed, or the guide's.
 * An item the address names is shown whatever the filters say; without one, the guide's item when
 * it passes the filters, else the first item that does, regressed first.
 */
export function targetOf(index: CaseIndex, selection: Selection) {
  const comparison = selection.cmp ?? index.showcase.comparison;
  const seeds = seedsOf(index, comparison);
  const seed = seedOf(seeds, selection.seed, index.showcase.featured.seed);
  const entries = rowsAt(index, comparison, seed);
  const matching = byStatus(entries.filter(entry => FILTERS.every(filter => filter(entry, selection, index))));
  const shown = shownOf(entries, matching, selection.item ?? guideItemOf(index, comparison, matching));
  return { comparison, seeds, seed, matching, ...shown, groups: groupsOf(matching, shown.outside) };
}

/** The filters the address carries, named as the page names them. */
export const filtersOf = (selection: Selection) =>
  [
    selection.status && STATUS_STYLES[selection.status].label,
    selection.subset && SCORING_TEXT.subset(selection.subset),
    selection.seed === 'all' && SCORING_TEXT.everySeed
  ].filter((label): label is string => typeof label === 'string');

const markOf = (ok: boolean) => CHECK_MARKS[ok ? 'true' : 'false'];

/** One side's result for one check: its words, any calls, and a mark when the check passed or failed. */
const checkCell = (text?: string, calls: WrittenCall[] = [], ok?: boolean) => ({
  text,
  calls,
  ok,
  mark: ok === undefined ? undefined : markOf(ok)
});
type CheckCell = ReturnType<typeof checkCell>;
export type { CheckCell };

const UNDETERMINED = checkCell(SCORING_TEXT.undetermined);
const ZERO_CALLS = checkCell(SCORING_TEXT.zeroCalls, [], false);

/** A check that needs the output parsed: after a syntax failure it cannot be judged. */
const afterSyntax = (cellOf: (run: RunDetail) => CheckCell) => (run: RunDetail) =>
  run.json_syntax_ok ? cellOf(run) : UNDETERMINED;

/** A check on the calls: an output that failed the schema counts as no calls. */
const afterSchema = (cellOf: (run: RunDetail) => CheckCell) =>
  afterSyntax(run => (run.schema_ok ? cellOf(run) : ZERO_CALLS));

const sameAction = (pair: PairDetail) => pair.gold !== null && pair.gold.action === pair.prediction?.action;
const otherAction = (pair: PairDetail) =>
  pair.gold !== null && pair.prediction !== null && pair.gold.action !== pair.prediction.action;

const actionsOf = (calls: Call[]) => calls.map(call => ACTION_LABELS[call.action]).join('、') || SCORING_TEXT.noCall;

/** Arguments are only judged on pairs whose actions match; with none, the row has no mark. */
function argumentsOk(run: RunDetail) {
  const paired = run.pairs.filter(sameAction);
  return paired.length ? paired.every(pair => !pair.different_fields.length) : undefined;
}

/** Each row of the check table, in the scorer's order. The whole-item verdict comes from the index. */
const CHECKS: Record<Check, (run: RunDetail, exact: boolean) => CheckCell> = {
  syntax: run => checkCell(run.json_syntax_ok ? SCORING_TEXT.parsed : SCORING_TEXT.unparsed, [], run.json_syntax_ok),
  schema: afterSyntax(run =>
    checkCell(run.schema_ok ? SCORING_TEXT.schemaOk : SCORING_TEXT.schemaFail, [], run.schema_ok)
  ),
  action: afterSchema(run => checkCell(actionsOf(run.normalized), [], run.pairs.every(sameAction))),
  arguments: afterSchema(run =>
    checkCell(run.normalized.length ? undefined : SCORING_TEXT.noCall, writtenCallsOf(run), argumentsOk(run))
  ),
  exact: (_, exact) => {
    const verdict = EXACT_VERDICTS[exact ? 'true' : 'false'];
    return checkCell(`${verdict.label} · ${verdict.score}`, [], exact);
  }
};

const cellOf = (check: Check, detail: CaseDetail, side: DecisionSide) => {
  const run = detail.runs[side.run];
  return run ? CHECKS[check](run, side.exact) : UNDETERMINED;
};

/** One line per side whose pairs include different actions: those pairs leave the argument denominator. */
const mismatchesOf = (detail: CaseDetail, sides: DecisionSide[]) =>
  sides.flatMap(side => {
    const count = (detail.runs[side.run]?.pairs ?? []).filter(otherAction).length;
    return count ? [SCORING_TEXT.mismatch(side.id, count)] : [];
  });

/** What only the item's detail tells: the question, the gold answer and every check. */
const readOf = (detail: CaseDetail, baseline: DecisionSide, candidate: DecisionSide) => ({
  prompt: detail.prompt,
  gold: { sentence: sentencesOf(detail.gold), calls: detail.gold.map(call => writtenCallOf(call)) },
  checks: CHECK_ORDER.map(check => ({
    id: check,
    label: CHECK_LABELS[check],
    baseline: cellOf(check, detail, baseline),
    candidate: cellOf(check, detail, candidate)
  })),
  mismatches: mismatchesOf(detail, [baseline, candidate])
});
export type ScoringRead = ReturnType<typeof readOf>;

/** The item in every seed of the comparison: the candidate's run and verdict, and the pair's status. */
const seedRowsOf = (item: IndexItem, comparison: string, seed: number | null) =>
  item.comparisons
    .filter(row => row.comparison === comparison)
    .map(row => {
      const outcome = item.runs[row.candidate_run];
      return {
        seed: row.seed,
        run: row.candidate_run,
        verdict: outcome && EXACT_VERDICTS[outcome.exact ? 'true' : 'false'],
        status: STATUS_STYLES[row.status],
        current: row.seed === seed
      };
    });
export type SeedRow = ReturnType<typeof seedRowsOf>[number];

/** A side's run counts behind the rate: items exactly right out of all items, with their places. */
function countsOf(experiments: Experiments, experimentId: string, side: DecisionSide) {
  const cell = experiments.experiments
    .find(experiment => experiment.id === experimentId)
    ?.cells.find(candidate => candidate.id === side.id);
  const counts = cell?.counts.find(candidate => candidate.run === side.run);
  return counts
    ? [
        {
          id: side.id,
          name: plainNameOf(experiments, side),
          run: side.run,
          exact: counts.exact,
          total: counts.total,
          ref: (field: string) =>
            refOf(
              'experiments.json',
              ['experiments', 'id', experimentId],
              ['cells', 'id', side.id],
              ['counts', 'run', side.run],
              field
            )
        }
      ]
    : [];
}
export type RunCount = ReturnType<typeof countsOf>[number];

/**
 * One item's scoring for a comparison at a seed (spec 4.7): both sides' names and verdicts from the
 * index at once; the question, the gold answer and every check once the item's detail is read.
 */
export function scoringOf(
  experiments: Experiments,
  comparison: string,
  item: IndexItem,
  seed: number | null,
  detail?: CaseDetail
) {
  const row = rowOf(item, comparison, seed);
  const pair = row && pairOf(experiments, row, item, detail);
  if (!row || !pair) {
    return undefined;
  }
  const sides = [pair.baseline, pair.candidate];
  return {
    itemId: item.item_id,
    split: item.split,
    summary: item.summary,
    seed,
    status: STATUS_STYLES[row.status],
    sides,
    read: detail && readOf(detail, pair.baseline, pair.candidate),
    answers: answersOf(experiments, sides, detail),
    seeds: seedRowsOf(item, comparison, seed),
    counts: sides.flatMap(side => countsOf(experiments, pair.comparison.experiment, side))
  };
}
export type Scoring = NonNullable<ReturnType<typeof scoringOf>>;
