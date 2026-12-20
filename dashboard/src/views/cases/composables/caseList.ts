import { ACTION_LABELS, SPLIT_LABELS, STATUS_STYLES, SWITCHER_TEXT } from '@/constants';
import { cellNameOf, rowsAt, seedsOf } from '@/composables/decision';
import { formatNum } from '@/format';
import type { CaseIndex, Experiments, Guide } from '@/service/api/data';
import { refOf } from '@/service/ref';
import { ActionSchema, ErrorTagSchema, KindSchema, type Status } from '@/service/schema/common';
import { OutcomeSchema, type Selection } from '@/service/schema/selection';
import {
  ANSWER_TEXT,
  CASE_STATUS_ORDER,
  ERROR_TAG_LABELS,
  KIND_LABELS,
  LIST_TEXT,
  OUTCOME_LABELS,
  OUTCOME_MARKS,
  SCORING_TEXT,
  STATUS_OUTCOMES
} from '../constants';
import { BESIDE_STATUS, byStatus, filtersOf, passes, seedOf, type Entry } from './filters';

/** A menu value that means "any": the address then leaves the filter out. */
export const ANY = 'any';

const plainOf = (experiments: Experiments, experiment: string, cell: string) =>
  cellNameOf(experiments, experiment, cell).plain;

/** The comparisons the index holds, each named by its two sides' plain names and its test set. */
const comparisonItemsOf = (index: CaseIndex, experiments: Experiments) =>
  experiments.comparisons
    .filter(comparison => seedsOf(index, comparison.id).length)
    .map(comparison => ({
      value: comparison.id,
      label: LIST_TEXT.comparison(
        plainOf(experiments, comparison.experiment, comparison.baseline),
        plainOf(experiments, comparison.experiment, comparison.candidate),
        SPLIT_LABELS[comparison.split]
      )
    }));

/** A training seed by the guide's version name; a seed the guide does not name keeps its number. */
const seedLabelOf = (guide: Guide, seed: number) => {
  const version = guide.versions.find(candidate => candidate.seed === seed);
  return version ? ANSWER_TEXT.version(version.name) : SWITCHER_TEXT.seedOption(seed);
};

/** The version menu: each training seed, and the items every seed got worse on when the index lists them. */
const seedItemsOf = (index: CaseIndex, guide: Guide, comparison: string, seeds: (number | null)[]) => [
  ...seeds.flatMap(seed => (seed === null ? [] : [{ value: String(seed), label: seedLabelOf(guide, seed) }])),
  ...(seeds.length > 1 && index.all_seeds_regressed[comparison]
    ? [{ value: 'all', label: SCORING_TEXT.everySeed }]
    : [])
];

/** A filter's menu: any value, then each value by its name. */
const menuOf = <K extends string>(values: readonly K[], labels: Record<K, string>) => [
  { value: ANY, label: LIST_TEXT.any },
  ...values.map(value => ({ value, label: labels[value] }))
];

/** The filter menus besides the comparison and seed (spec 4.7): error tag, gold action, item kind and which side got it wrong. */
export const FILTER_MENUS = [
  { key: 'tag', label: LIST_TEXT.tag, items: menuOf(ErrorTagSchema.options, ERROR_TAG_LABELS) },
  { key: 'gold', label: LIST_TEXT.gold, items: menuOf(ActionSchema.options, ACTION_LABELS) },
  { key: 'kind', label: LIST_TEXT.kind, items: menuOf(KindSchema.options, KIND_LABELS) },
  { key: 'outcome', label: LIST_TEXT.outcome, items: menuOf(OutcomeSchema.options, OUTCOME_LABELS) }
] as const;

/** The status buttons: every item, then each status, each with how many items pass the other filters. */
const statusButtonsOf = (entries: Entry[], current: Status | 'all') =>
  [
    { value: 'all' as const, label: LIST_TEXT.all, color: 'neutral' as const, icon: undefined, count: entries.length },
    ...CASE_STATUS_ORDER.map(status => ({
      value: status,
      ...STATUS_STYLES[status],
      count: entries.filter(entry => entry.row.status === status).length
    }))
  ].map(button => ({ ...button, text: formatNum(button.count, 'count'), current: button.value === current }));

/** A subset the address names, as two columns: how often each side asked back and got it exactly right. */
function subsetOf(index: CaseIndex, experiments: Experiments, guide: Guide, id?: string) {
  const subset = index.subsets.find(candidate => candidate.id === id);
  const comparison = experiments.comparisons.find(candidate => candidate.id === subset?.comparison);
  if (!subset || !comparison) {
    return undefined;
  }
  const total = formatNum(subset.items.length, 'count');
  const ref = (seed: number | null, field: string) =>
    refOf('cases/index.json', ['subsets', 'id', subset.id], ['seeds', 'seed', String(seed)], field);
  const side = (seed: number | null, prefix: 'baseline' | 'candidate', asked: number, exact: number) => ({
    asked: { text: formatNum(asked, 'count'), ref: ref(seed, `${prefix}_asked`) },
    exact: { text: formatNum(exact, 'count'), ref: ref(seed, `${prefix}_exact`) }
  });
  return {
    id: subset.id,
    total,
    names: [comparison.baseline, comparison.candidate].map(cell => plainOf(experiments, comparison.experiment, cell)),
    seeds: subset.seeds.map(seed => ({
      seed: seed.seed === null ? LIST_TEXT.once : seedLabelOf(guide, seed.seed),
      sides: [
        side(seed.seed, 'baseline', seed.baseline_asked, seed.baseline_exact),
        side(seed.seed, 'candidate', seed.candidate_asked, seed.candidate_exact)
      ]
    }))
  };
}
export type SubsetView = NonNullable<ReturnType<typeof subsetOf>>;

/** The comparison's test set; it fixes the split. */
const splitOf = (index: CaseIndex, experiments: Experiments, comparison: string) =>
  SPLIT_LABELS[experiments.comparisons.find(candidate => candidate.id === comparison)?.split ?? index.defaults.split];

/**
 * The case list (spec 4.7): the address's comparison, seed and filters, else the export's defaults
 * (a comparison, a seed and a status). Every count and row comes from the index alone; the item the
 * address names is the one shown beside the list.
 */
export function caseListOf(index: CaseIndex, experiments: Experiments, guide: Guide, selection: Selection) {
  const comparison = selection.cmp ?? index.defaults.comparison;
  const seeds = seedsOf(index, comparison);
  const seed = seedOf(seeds, selection.seed, index.defaults.seed);
  const chosen = { ...selection, status: selection.status ?? index.defaults.status };
  const entries = rowsAt(index, comparison, seed);
  const others = entries.filter(passes(chosen, index, BESIDE_STATUS));
  const matching = byStatus(others.filter(passes(chosen, index, ['status'])));
  const selected = entries.find(entry => entry.item.item_id === selection.item);
  const pair = experiments.comparisons.find(candidate => candidate.id === comparison);
  return {
    comparison,
    comparisons: comparisonItemsOf(index, experiments),
    split: splitOf(index, experiments, comparison),
    seed,
    seedValue: selection.seed === 'all' ? 'all' : String(seed),
    seeds: seedItemsOf(index, guide, comparison, seeds),
    names: pair
      ? [pair.baseline, pair.candidate].map(cell => plainOf(experiments, pair.experiment, cell))
      : [LIST_TEXT.baseline, LIST_TEXT.candidate],
    filters: filtersOf(chosen),
    statuses: statusButtonsOf(others, chosen.status),
    rows: matching.map(({ item, row }) => ({
      id: item.item_id,
      summary: item.summary,
      gold: item.gold_actions.map(action => ACTION_LABELS[action]).join('、'),
      status: STATUS_STYLES[row.status],
      marks: STATUS_OUTCOMES[row.status].map(right => OUTCOME_MARKS[right ? 'true' : 'false']),
      current: item.item_id === selection.item
    })),
    selected,
    chosen,
    subset: subsetOf(index, experiments, guide, selection.subset)
  };
}
export type CaseList = ReturnType<typeof caseListOf>;
