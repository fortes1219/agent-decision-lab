import { ACTION_LABELS, MATRIX_COLUMN_LABELS, MATRIX_ROW_LABELS, STATUS_STYLES } from '@/constants';
import type { CaseIndex, IndexItem, ItemComparison } from '@/service/api/data';
import type { Outcome, Selection } from '@/service/schema/selection';
import {
  CASE_STATUS_ORDER,
  ERROR_TAG_LABELS,
  FILTER_TEXT,
  KIND_LABELS,
  OUTCOME_LABELS,
  SCORING_TEXT
} from '../constants';

/** An item with its row for the comparison and seed in view. */
export interface Entry {
  item: IndexItem;
  row: ItemComparison;
}

const sidesOf = (row: ItemComparison) => [row.baseline_run, row.candidate_run];

const wrong = (entry: Entry, run: string) => entry.item.runs[run]?.exact === false;

/** Each outcome's test on an item's row: a side not exactly right, or the pair's answers changed. */
const OUTCOMES: Record<Outcome, (entry: Entry) => boolean> = {
  base_wrong: entry => wrong(entry, entry.row.baseline_run),
  ft_wrong: entry => wrong(entry, entry.row.candidate_run),
  changed: entry => entry.row.status === 'improved' || entry.row.status === 'regressed'
};

/**
 * Filters the address may carry, shared by the case list and the scoring; each passes every item
 * when the address leaves it out (spec 4.3, 4.7).
 */
const FILTERS = {
  status: (entry: Entry, { status }: Selection) =>
    status === undefined || status === 'all' || entry.row.status === status,
  subset: (entry: Entry, { subset }: Selection, index: CaseIndex) =>
    subset === undefined ||
    index.subsets.some(
      shown => shown.id === subset && shown.split === entry.item.split && shown.items.includes(entry.item.item_id)
    ),
  everySeed: (entry: Entry, { seed }: Selection, index: CaseIndex) =>
    seed !== 'all' || (index.all_seeds_regressed[entry.row.comparison] ?? []).includes(entry.item.item_id),
  /** Either side of the pair was marked with the error. */
  tag: (entry: Entry, { tag }: Selection) =>
    tag === undefined || sidesOf(entry.row).some(run => entry.item.runs[run]?.tags.includes(tag)),
  gold: (entry: Entry, { gold }: Selection) => gold === undefined || entry.item.gold_actions.includes(gold),
  kind: (entry: Entry, { kind }: Selection) => kind === undefined || entry.item.kind === kind,
  outcome: (entry: Entry, { outcome }: Selection) => outcome === undefined || OUTCOMES[outcome](entry),
  /** The matrix's run made a decision that lands in the picked cell. */
  cell: (entry: Entry, { cell }: Selection) =>
    cell === undefined ||
    (entry.item.runs[cell.run]?.cells ?? []).some(([row, column]) => row === cell.row && column === cell.column)
};
type FilterKey = keyof typeof FILTERS;

const FILTER_KEYS = Object.keys(FILTERS).filter((key): key is FilterKey => key in FILTERS);

/** Every filter but the status: the items the status counts are taken over. */
export const BESIDE_STATUS = FILTER_KEYS.filter(key => key !== 'status');

/** Whether an item passes the filters named, all of them unless told otherwise. */
export const passes =
  (selection: Selection, index: CaseIndex, keys: readonly FilterKey[] = FILTER_KEYS) =>
  (entry: Entry) =>
    keys.every(key => FILTERS[key](entry, selection, index));

/** The address's seed when the comparison has it, else the fallback seed, else its first. */
export const seedOf = (seeds: (number | null)[], wanted: Selection['seed'], fallback: number) =>
  seeds.find(seed => seed === wanted) ?? seeds.find(seed => seed === fallback) ?? seeds[0] ?? null;

/** Regressed items first (spec 4.7), then improved, both wrong and both right. */
export const byStatus = (entries: Entry[]) =>
  CASE_STATUS_ORDER.flatMap(status => entries.filter(entry => entry.row.status === status));

/** Each filter's name on the page; a filter the address leaves out has none. */
const LABELS: { [K in FilterKey]: (selection: Selection) => string | undefined } = {
  status: ({ status }) => (status === undefined || status === 'all' ? undefined : STATUS_STYLES[status].label),
  subset: ({ subset }) => subset && SCORING_TEXT.subset,
  everySeed: ({ seed }) => (seed === 'all' ? SCORING_TEXT.everySeed : undefined),
  tag: ({ tag }) => tag && FILTER_TEXT.tag(ERROR_TAG_LABELS[tag]),
  gold: ({ gold }) => gold && FILTER_TEXT.gold(ACTION_LABELS[gold]),
  kind: ({ kind }) => kind && FILTER_TEXT.kind(KIND_LABELS[kind]),
  outcome: ({ outcome }) => outcome && OUTCOME_LABELS[outcome],
  cell: ({ cell }) => cell && FILTER_TEXT.cell(MATRIX_ROW_LABELS[cell.row], MATRIX_COLUMN_LABELS[cell.column])
};

/** The filters the address carries, named as the page names them. */
export const filtersOf = (selection: Selection) =>
  FILTER_KEYS.map(key => LABELS[key](selection)).filter((label): label is string => typeof label === 'string');

/** The address with every filter dropped. */
export const NO_FILTERS = {
  status: undefined,
  subset: undefined,
  tag: undefined,
  gold: undefined,
  kind: undefined,
  outcome: undefined,
  cell: undefined
} satisfies Selection;
